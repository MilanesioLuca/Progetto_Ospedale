import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'app-dashboard-amministratore',
  templateUrl: './dashboard-amministratore.html',
  styleUrls: ['./dashboard-amministratore.css'],
  standalone: true,
  imports: [FormsModule, CommonModule]
})
export class DashboardAmministratore implements OnInit {
  nomeAdmin: string = "";
  mediciDaApprovare: any[] = [];
  listaCategorie: any[] = [];
  tutteLePrenotazioni: any[] = [];
  pazienti: any[] = [];

  listaMediciTotale: any[] = [];
  listaVisiteTotale: any[] = [];
  mediciFiltrati: any[] = [];
  visiteFiltrate: any[] = [];
  orariDisponibili: string[] = ["08:00", "09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
  orariFiltrati: string[] = [];

  nuovaPreno = {
    ID_Paziente: '',
    ID_Categoria: '',
    ID_Medico: '',
    ID_Visita: '',
    data: '',
    ora: ''
  };

  nuovoRepartoNome: string = "";

  nuovaVisita = {
    nome: "",
    id_categoria: ""
  };

  listaMediciGestione: any[] = [];

  constructor(private router: Router) {
    const user = JSON.parse(localStorage.getItem('utente') || '{}');
    this.nomeAdmin = user.nome || "Amministratore";
  }

  ngOnInit() {
    this.caricaDatiIniziali();
    this.caricaRichiesteMedici();
    this.caricaTabellaPrenotazioni();
    this.caricaTuttiMedici();
  }

  async caricaDatiIniziali() {
    try {
      //Carico pazienti e medici approvati
      const resDati = await fetch("http://localhost:8081/dati-completi-admin");
      const dati = await resDati.json();
      this.pazienti = dati.pazienti;
      this.listaMediciTotale = dati.medici;

      //Caricao categorie e visite
      const resForm = await fetch("http://localhost:8081/dati-form");
      const formDati = await resForm.json();
      this.listaCategorie = formDati.filter((i: any) => i.tipo === 'categorie');
      this.listaVisiteTotale = formDati.filter((i: any) => i.tipo === 'visite');
    } catch (e) {
      console.error("Errore caricamento dati:", e);
    }
  }

  filtraPerReparto() {
    const catId = this.nuovaPreno.ID_Categoria;

    this.visiteFiltrate = this.listaVisiteTotale.filter(v => v.ID_Categoria == catId);

    const catSelezionata = this.listaCategorie.find(c => c.ID == catId);

    if (catSelezionata) {
      this.mediciFiltrati = this.listaMediciTotale.filter(m => m.Reparto === catSelezionata.nome);

    }

    this.nuovaPreno.ID_Medico = '';
    this.nuovaPreno.ID_Visita = '';
    this.orariFiltrati = [];
  }

  async aggiornaOrari() {
    if (!this.nuovaPreno.ID_Medico || !this.nuovaPreno.data) return;

    try {
      const res = await fetch(`http://localhost:8081/orari-occupati?idMedico=${this.nuovaPreno.ID_Medico}&data=${this.nuovaPreno.data}`);
      const occupati: string[] = await res.json();

      //Trasformiamo eventuali 09:00:00 in 09:00
      const occupatiPuliti = occupati.map(o => o.substring(0, 5));

      this.orariFiltrati = this.orariDisponibili.filter(ora => !occupatiPuliti.includes(ora));

      console.log("Ore occupate dal DB:", occupatiPuliti);
    } catch (e) {
      this.orariFiltrati = [...this.orariDisponibili];
    }
  }

  async creaPrenotazioneAdmin() {
    const dataOra = `${this.nuovaPreno.data} ${this.nuovaPreno.ora}:00`;
    const payload = {
      ID_Paziente: this.nuovaPreno.ID_Paziente,
      ID_Medico: this.nuovaPreno.ID_Medico,
      ID_Visita: this.nuovaPreno.ID_Visita,
      ID_Categoria: this.nuovaPreno.ID_Categoria,
      Data_prenotazione: dataOra,
      Pagato: 1
    };

    const res = await fetch("http://localhost:8081/prenota", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      alert("Prenotazione salvata!");
      this.caricaTabellaPrenotazioni();
      this.nuovaPreno = { ID_Paziente: '', ID_Categoria: '', ID_Medico: '', ID_Visita: '', data: '', ora: '' };
    }
  }

  async caricaRichiesteMedici() {
    const res = await fetch("http://localhost:8081/medici-da-approvare");
    this.mediciDaApprovare = await res.json();
  }

  async gestisciMedico(id: number, azione: string) {
    const res = await fetch("http://localhost:8081/gestisci-medico", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, azione })
    });
    if (res.ok) this.caricaRichiesteMedici();
  }

  async caricaTabellaPrenotazioni() {
    const res = await fetch("http://localhost:8081/prenotazioni?ruolo=Amministratore");
    this.tutteLePrenotazioni = await res.json();
  }

  async eliminaPrenotazione(p: any) {
    if (!confirm("Eliminare definitivamente questa prenotazione?")) return;

    const res = await fetch("http://localhost:8081/disdici", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idPaziente: p.ID_Paziente,
        dataPreno: p.Data_prenotazione_raw || p.Data_prenotazione,
        idMedico: p.ID_Medico
      })
    });

    if (res.ok) this.caricaTabellaPrenotazioni();
  }

  async segnaComePagato(p: any) {
    if (!confirm("Confermare il pagamento per questa prenotazione?")) return;

    try {
      const res = await fetch("http://localhost:8081/paga-ora", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idPaziente: p.ID_Paziente,
          idMedico: p.ID_Medico,
          dataPrenotazione: p.Data_prenotazione_raw || p.Data_prenotazione
        })
      });

      if (res.ok) {
        alert("Pagamento registrato con successo!");
        this.caricaTabellaPrenotazioni();
      } else {
        alert("Errore durante l'aggiornamento del pagamento.");
      }
    } catch (e) {
      console.error("Errore pagamento:", e);
    }
  }

  async aggiungiReparto() {
    if (!this.nuovoRepartoNome.trim()) return;

    const res = await fetch("http://localhost:8081/aggiungi-reparto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome: this.nuovoRepartoNome })
    });

    if (res.ok) {
      alert("Reparto aggiunto!");
      this.nuovoRepartoNome = "";
      await this.caricaDatiIniziali();
    }
  }

  async aggiungiVisita() {
    if (!this.nuovaVisita.nome || !this.nuovaVisita.id_categoria) {
      alert("Compila tutti i campi della visita");
      return;
    }

    const res = await fetch("http://localhost:8081/aggiungi-visita", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome: this.nuovaVisita.nome,
        id_categoria: this.nuovaVisita.id_categoria
      })
    });

    if (res.ok) {
      alert("Tipo di visita aggiunto!");
      this.nuovaVisita = { nome: "", id_categoria: "" };
      await this.caricaDatiIniziali();
    }
  }

  async caricaTuttiMedici() {
    try {
      const res = await fetch("http://localhost:8081/tutti-i-medici");
      this.listaMediciGestione = await res.json();
    } catch (e) {
      console.error("Errore caricamento lista medici:", e);
    }
  }

  async eliminaMedico(id: number) {
    if (!confirm("Sei sicuro di voler eliminare questo medico? L'azione è irreversibile e potrebbe fallire se il medico ha prenotazioni associate.")) return;

    try {
      const res = await fetch(`http://localhost:8081/elimina-medico/${id}`, {
        method: "DELETE"
      });

      if (res.ok) {
        alert("Medico eliminato correttamente.");
        this.caricaTuttiMedici();
        this.caricaDatiIniziali();
      } else {
        const errore = await res.json();
        alert(errore.error);
      }
    } catch (e) {
      alert("Errore durante l'eliminazione.");
    }
  }

  logout() {
    localStorage.clear();
    this.router.navigate(['/login']);
  }
}