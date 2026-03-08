var express = require("express")
var mysql = require("mysql")
var app = express()
var porta = 8081

function getConnection() {
    var connection = mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'ospedale'
    });
    connection.connect()

    return connection;
}

app.listen(porta, () => {
    console.log("Il server è stato avviato sulla porta " + porta)
})

app.use((richiesta, risposta, next) => {
    console.log(richiesta.url)
    next()
})

app.use(express.static("public"));

app.use(express.json())

var cors = require("cors");
app.use(cors());

//verifico che l'utente esista nella tabella Pazienti Medici o Amministratori e restituisco l' ID
app.post("/login", (richiesta, risposta) => {
    const { username, password } = richiesta.body;
    const connection = getConnection();

    //Pazienti
    const queryPaz = "SELECT ID, Nome, Cognome, Email, Esente, 'Paziente' as ruolo FROM Pazienti WHERE Email = ? AND Password = ?";

    connection.query(queryPaz, [username, password], (error, results) => {
        if (error) {
            console.error("Errore Query Pazienti:", error);
            connection.end();
            return risposta.status(500).json({ error: "Errore del server" });
        }

        if (results && results.length > 0) {
            connection.end();
            return risposta.json({
                id: results[0].ID,
                nome: results[0].Nome,
                cognome: results[0].Cognome,
                ruolo: "Paziente",
                esente: results[0].Esente
            });
        }

        //Medici
        const queryMed = "SELECT ID, Nome, Cognome, Confermato, 'Medico' as ruolo FROM Medici WHERE Email = ? AND Password = ?";
        connection.query(queryMed, [username, password], (error, results) => {
            if (error) { /* ... gestione errore ... */ }

            if (results && results.length > 0) {
                //se è approvato
                if (results[0].Confermato === 0) {
                    connection.end();
                    return risposta.status(403).json({ error: "Account in attesa di conferma dall'amministratore." });
                }

                connection.end();
                return risposta.json({
                    id: results[0].ID,
                    nome: results[0].Nome,
                    cognome: results[0].Cognome,
                    ruolo: "Medico"
                });
            }

            //Amministratore
            const queryAdmin = "SELECT ID, Nome, 'Amministratore' as ruolo FROM Amministratore WHERE Email = ? AND Password = ?";
            connection.query(queryAdmin, [username, password], (error, results) => {
                connection.end(); // Chiudiamo la connessione alla fine dell'ultima query

                if (error) {
                    console.error("Errore Query Admin:", error);
                    return risposta.status(500).json({ error: "Errore del server" });
                }

                if (results && results.length > 0) {
                    risposta.json({
                        id: results[0].ID,
                        nome: results[0].Nome,
                        ruolo: "Amministratore"
                    });
                } else {
                    risposta.status(401).json({ error: "Credenziali non valide" });
                }
            });
        });
    });
});

app.post("/registra-paziente", (richiesta, risposta) => {
    const d = richiesta.body;
    const connection = getConnection();

    const query = `INSERT INTO Pazienti 
        (Nome, Cognome, Data_Nascita, Esente, Codice_Fiscale, Immagine, Email, Password) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

    const values = [
        d.nome,
        d.cognome,
        d.data_nascita,
        d.esente,
        d.codice_fiscale,
        d.immagine || 'paziente.png',
        d.email,
        d.password
    ];

    connection.query(query, values, (error, results) => {
        connection.end();
        if (error) {
            console.error("Errore DB Paziente:", error);
            return risposta.status(500).json({ error: "Errore durante la registrazione paziente" });
        }
        risposta.json({ message: "Paziente registrato!", id: results.insertId });
    });
});

app.post("/registra-medico", (richiesta, risposta) => {
    const d = richiesta.body;
    const connection = getConnection();

    const query = `INSERT INTO Medici 
        (Nome, Cognome, Email, Password, Reparto, Confermato) 
        VALUES (?, ?, ?, ?, ?, 0)`;

    const values = [d.nome, d.cognome, d.email, d.password, d.reparto];

    connection.query(query, values, (error, results) => {
        connection.end();
        if (error) {
            return risposta.status(500).json({ error: "Errore durante la registrazione" });
        }
        risposta.json({ message: "Registrazione effettuata. In attesa di conferma." });
    });
});

//Recupero categorie e visite per i menu

app.get("/dati-form", (req, res) => {
    const connection = getConnection();
    const query = `
        SELECT 'categorie' as tipo, ID, Categoria as nome, NULL as ID_Categoria FROM Categorie
        UNION ALL
        SELECT 'visite' as tipo, ID, Visita as nome, ID_Categoria FROM Visite
    `;
    connection.query(query, (err, results) => {
        connection.end();
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

//Recupero i medici filtrati per categoria/reparto
app.get("/medici-reparto", (req, res) => {
    const id_reparto = req.query.id_reparto;
    const connection = getConnection();
    const sql = `
        SELECT ID, Nome, Cognome 
        FROM Medici 
        WHERE Reparto = ? AND Confermato = 1`;

    connection.query(sql, [id_reparto], (err, results) => {
        connection.end();
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});


app.get('/info-medico', (req, res) => {
    const idMed = req.query.id;
    const connection = getConnection();

    const sql = `
        SELECT m.*, c.ID as ID_Reparto, c.Categoria as Nome_Reparto
        FROM Medici m 
        LEFT JOIN Categorie c ON (TRIM(m.Reparto) = CAST(c.ID AS CHAR) OR TRIM(m.Reparto) = TRIM(c.Categoria))
        WHERE m.ID = ?`;

    connection.query(sql, [idMed], (err, results) => {
        connection.end();
        if (err) return res.status(500).json(err);
        if (results.length === 0) return res.status(404).json({ error: "Medico non trovato" });
        
        const medico = results[0];
        
        console.log(`[DEBUG] Medico: ${medico.Cognome} | Valore Reparto: "${medico.Reparto}" | ID Trovato: ${medico.ID_Reparto}`);
        
        res.json(medico);
    });
});

app.post('/prenota', (req, res) => {
    const {
        ID_Paziente,
        Data_prenotazione,
        ID_Categoria,
        ID_Visita,
        ID_Medico,
        esenzione,
        Pagato,
        cfPaziente
    } = req.body;

    console.log("[DEBUG] Ricevuta richiesta prenota:", req.body);

    const connection = getConnection();

    let statoPagamento = 0;
    if (Pagato === 1 || Pagato === true || esenzione === '100%') {
        statoPagamento = 1;
    }

    const sqlInsert = `INSERT INTO Prenotazioni 
        (ID_Paziente, Data_prenotazione, ID_Categoria, ID_Visita, ID_Medico, Pagato) 
        VALUES (?, ?, ?, ?, ?, ?)`;

    const eseguiInsert = (idFinale) => {
        const values = [idFinale, Data_prenotazione, ID_Categoria, ID_Visita, ID_Medico, statoPagamento];
        console.log("[DEBUG] Eseguo Insert con valori:", values);

        connection.query(sqlInsert, values, (err) => {
            connection.end();
            if (err) {
                console.error("[ERRORE SQL]:", err.message);
                if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: "Orario già occupato" });
                return res.status(500).json({ error: err.message });
            }
            res.json({ success: true, pagato: statoPagamento });
        });
    };

    //Ricerca del paziente
    if (cfPaziente && cfPaziente.trim() !== "") {
        console.log("[DEBUG] Cerco paziente con CF:", cfPaziente);
        connection.query("SELECT ID FROM Pazienti WHERE Codice_Fiscale = ?", [cfPaziente], (err, results) => {
            if (err) {
                console.error("[ERRORE CF]:", err);
                connection.end();
                return res.status(500).json({ error: "Errore ricerca CF" });
            }
            if (results.length === 0) {
                connection.end();
                return res.status(404).json({ error: "Paziente con questo Codice Fiscale non trovato" });
            }
            eseguiInsert(results[0].ID);
        });
    } else {
        if (!ID_Paziente) {
            connection.end();
            return res.status(400).json({ error: "ID Paziente mancante" });
        }
        eseguiInsert(ID_Paziente);
    }
});

app.get('/prenotazioni', (req, res) => {
    const { id_utente, ruolo } = req.query;
    const connection = getConnection();

    let sql = "";
    let params = [];

    if (ruolo === 'Amministratore') {
        //Cosa vede Admin
        sql = `SELECT paz.Nome, paz.Cognome, m.Cognome as nome_medico, v.Visita, p.Pagato, 
               p.ID_Paziente, p.ID_Medico,
               DATE_FORMAT(p.Data_prenotazione, '%Y-%m-%d %H:%i') AS Data_prenotazione
               FROM Prenotazioni p
               JOIN Visite v ON p.ID_Visita = v.ID
               JOIN Pazienti paz ON p.ID_Paziente = paz.ID
               JOIN Medici m ON p.ID_Medico = m.ID
               ORDER BY p.Data_prenotazione DESC`;
        //Cosa vede Medico
    } else if (ruolo === 'Medico') {
        sql = `SELECT paz.Nome, paz.Cognome, v.Visita, p.Pagato, 
               p.ID_Paziente, p.ID_Medico, -- Fondamentali per il disdici
               DATE_FORMAT(p.Data_prenotazione, '%Y-%m-%d %H:%i') AS Data_prenotazione
               FROM Prenotazioni p
               JOIN Visite v ON p.ID_Visita = v.ID
               JOIN Pazienti paz ON p.ID_Paziente = paz.ID
               WHERE p.ID_Medico = ? ORDER BY p.Data_prenotazione ASC`;
    } else {
        sql = `SELECT m.Cognome as nome_medico, v.Visita, p.Pagato, 
               p.ID_Paziente, p.ID_Medico, -- Fondamentali per il disdici
               DATE_FORMAT(p.Data_prenotazione, '%Y-%m-%d %H:%i') AS Data_prenotazione
               FROM Prenotazioni p
               JOIN Visite v ON p.ID_Visita = v.ID
               JOIN Medici m ON p.ID_Medico = m.ID
               WHERE p.ID_Paziente = ? ORDER BY p.Data_prenotazione ASC`;
    }

    connection.query(sql, [id_utente], (err, results) => {
        connection.end();
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

app.get('/orari-occupati', (req, res) => {
    const { idMedico, data } = req.query;
    const connection = getConnection();

    const sql = `SELECT DATE_FORMAT(Data_prenotazione, '%H:%i') as ora 
                 FROM Prenotazioni 
                 WHERE ID_Medico = ? AND DATE(Data_prenotazione) = ?`;

    connection.query(sql, [idMedico, data], (err, results) => {
        connection.end();
        if (err) return res.status(500).json(err);
        const oreOccupate = results.map(r => r.ora);
        res.json(oreOccupate);
    });
});

//Cancellazzione
app.delete('/prenotazione', (req, res) => {
    const { idPaziente, data, idMedico } = req.query;
    const connection = getConnection();

    const sql = "DELETE FROM Prenotazioni WHERE ID_Paziente = ? AND Data_prenotazione = ? AND ID_Medico = ?";

    connection.query(sql, [idPaziente, data, idMedico], (err, result) => {
        connection.end();
        if (err) return res.status(500).json({ error: err.message });

        if (result.affectedRows === 0) {
            console.log("Dati ricevuti per delete:", { idPaziente, data, idMedico });
            return res.status(404).json({ error: "Non trovato. Verifica formato data." });
        }
        res.json({ message: "Eliminato" });
    });
});


app.get('/info-visita', (req, res) => {
    const idVisita = req.query.id;
    const connection = getConnection();
    const sql = "SELECT Visita FROM Visite WHERE ID = ?";

    connection.query(sql, [idVisita], (err, result) => {
        connection.end();
        if (err) return res.status(500).json(err);
        res.json(result[0] || { Visita: "Visita Generica" });
    });
});

app.post('/paga-ora', (req, res) => {
    const { idPaziente, idMedico, dataPrenotazione } = req.body;
    const connection = getConnection();

    const sql = `UPDATE Prenotazioni 
                 SET Pagato = 1 
                 WHERE ID_Paziente = ? AND ID_Medico = ? AND Data_prenotazione = ?`;

    connection.query(sql, [idPaziente, idMedico, dataPrenotazione], (err, result) => {
        connection.end();
        if (err) {
            console.error("Errore UPDATE:", err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true });
    });
});

//Recupero i pazienti e i medici confermati
app.get("/dati-completi-admin", (req, res) => {
    const connection = getConnection();
    const sqlPazienti = "SELECT ID, Nome, Cognome, Codice_Fiscale FROM Pazienti";
    const sqlMedici = `
    SELECT m.ID, m.Nome, m.Cognome, c.Categoria as Reparto 
    FROM Medici m
    LEFT JOIN Categorie c ON m.Reparto = c.ID
    WHERE m.Confermato = 1`;

    connection.query(sqlPazienti, (err, pazienti) => {
        if (err) return res.status(500).json(err);
        connection.query(sqlMedici, (err, medici) => {
            connection.end();
            if (err) return res.status(500).json(err);
            res.json({ pazienti, medici });
        });
    });
});

//Recupero i medici non ancora confermati
app.get("/medici-da-approvare", (req, res) => {
    const connection = getConnection();
    const sql = `
        SELECT m.ID, m.Nome, m.Cognome, m.Email, c.Categoria as Reparto 
        FROM Medici m
        LEFT JOIN Categorie c ON m.Reparto = c.ID
        WHERE m.Confermato = 0`;

    connection.query(sql, (err, results) => {
        connection.end();
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

//Approvazione o meno del medico
app.post("/gestisci-medico", (req, res) => {
    const { id, azione } = req.body;
    const connection = getConnection();

    let sql = "";
    if (azione === 'approva') {
        sql = "UPDATE Medici SET Confermato = 1 WHERE ID = ?";
    } else {
        sql = "DELETE FROM Medici WHERE ID = ?";
    }

    connection.query(sql, [id], (err, results) => {
        connection.end();
        if (err) return res.status(500).json(err);
        res.json({ success: true });
    });
});

//Cancellazzione prenotazioni
app.post("/disdici", (req, res) => {
    const { idPaziente, dataPreno, idMedico } = req.body;
    const connection = getConnection();
    const sql = "DELETE FROM Prenotazioni WHERE ID_Paziente = ? AND Data_prenotazione = ? AND ID_Medico = ?";

    connection.query(sql, [idPaziente, dataPreno, idMedico], (err, result) => {
        connection.end();
        if (err) return res.status(500).json(err);
        res.json({ success: true });
    });
});

//Aggiunta del raparto
app.post("/aggiungi-reparto", (req, res) => {
    const { nome } = req.body;
    const connection = getConnection();
    const sql = "INSERT INTO Categorie (Categoria) VALUES (?)";

    connection.query(sql, [nome], (err, result) => {
        connection.end();
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, id: result.insertId });
    });
});

//Aggiunta della visita
app.post("/aggiungi-visita", (req, res) => {
    const { nome, id_categoria } = req.body;
    const connection = getConnection();
    const sql = "INSERT INTO Visite (Visita, ID_Categoria) VALUES (?, ?)";

    connection.query(sql, [nome, id_categoria], (err, result) => {
        connection.end();
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, id: result.insertId });
    });
});

//Recupero tutti i medici approvati
app.get("/tutti-i-medici", (req, res) => {
    const connection = getConnection();
    const sql = `
        SELECT m.ID, m.Nome, m.Cognome, m.Email, m.Reparto as RepartoID, c.Categoria as NomeReparto 
        FROM Medici m 
        LEFT JOIN Categorie c ON (TRIM(m.Reparto) = CAST(c.ID AS CHAR) OR TRIM(m.Reparto) = TRIM(c.Categoria))
        WHERE m.Confermato = 1`;

    connection.query(sql, (err, results) => {
        connection.end();
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

//Elimino un medico
app.delete("/elimina-medico/:id", (req, res) => {
    const idMed = req.params.id;
    const connection = getConnection();
    
    const sql = "DELETE FROM Medici WHERE ID = ?";
    
    connection.query(sql, [idMed], (err, results) => {
        connection.end();
        if (err) {
            console.error(err);
            return res.status(500).json({ error: "Impossibile eliminare il medico. Potrebbe avere prenotazioni attive." });
        }
        res.json({ message: "Medico eliminato con successo" });
    });
});

//Recupero l'elenco delle categorie
app.get("/categorie", (req, res) => {
    const connection = getConnection();
    const sql = "SELECT ID, Categoria as nome FROM Categorie ORDER BY Categoria ASC";
    
    connection.query(sql, (err, results) => {
        connection.end();
        if (err) {
            console.error("Errore recupero categorie:", err);
            return res.status(500).json(err);
        }
        res.json(results);
    });
});