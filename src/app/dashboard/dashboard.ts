import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  //Sessione
  ruolo: string = '';
  id_utente: number = 0;
  nome_utente: string = '';
  esenzione_utente: string = 'No';
  id_reparto_medico: number | null = null;

  categorie: any[] = [];
  visiteDisponibili: any[] = [];
  visiteFiltrate: any[] = [];
  mediciFiltrati: any[] = [];
  prenotazioni: any[] = [];

  //Orari
  orariDisponibili: string[] = ["08:00", "09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
  orariFiltrati: string[] = [];
  orarioSelezionato: string = "";

  //Calendario
  dataCorrente: Date = new Date();
  giorniMese: number[] = [];
  vuotiIniziali: number[] = [];
  giornoSelezionato: number | null = null;
  nomiGiorniSettimana: string[] = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
  nomiMesi: string[] = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];

  //Prenotazione
  booking = {
    ID_Categoria: '',
    ID_Visita: '',
    ID_Medico: '',
    cfPaziente: ''
  };

  constructor(private router: Router) { }

  async ngOnInit() {
    this.orariFiltrati = [...this.orariDisponibili];

    const session = localStorage.getItem('utente');

    if (session) {
      const user = JSON.parse(session);
      this.ruolo = user.ruolo;
      this.id_utente = user.id;
      this.nome_utente = user.nome || user.username || 'Utente';
      this.esenzione_utente = user.esente || 'No';
    } else {
      this.router.navigate(['/login']);
      return;
    }

    this.generaCalendario();
    await this.caricaDatiIniziali();
    await this.caricaPrenotazioni();
  }

  generaCalendario() {
    const anno = this.dataCorrente.getFullYear();
    const mese = this.dataCorrente.getMonth();
    const ultimoGiorno = new Date(anno, mese + 1, 0).getDate();
    this.giorniMese = Array.from({ length: ultimoGiorno }, (_, i) => i + 1);
    const primoGiornoSettimana = new Date(anno, mese, 1).getDay();
    const offset = primoGiornoSettimana === 0 ? 6 : primoGiornoSettimana - 1;
    this.vuotiIniziali = Array.from({ length: offset }, (_, i) => i);
  }

  cambiaMese(direzione: number) {
    this.dataCorrente.setMonth(this.dataCorrente.getMonth() + direzione);
    this.dataCorrente = new Date(this.dataCorrente);
    this.giornoSelezionato = null;
    this.generaCalendario();
    this.caricaPrenotazioni();
  }

  get meseCorrente(): string { return this.nomiMesi[this.dataCorrente.getMonth()]; }
  get annoCorrente(): number { return this.dataCorrente.getFullYear(); }

  selezionaGiorno(g: number) {
    this.giornoSelezionato = g;
    this.orarioSelezionato = "";

    if (this.ruolo === 'Medico') {
      this.booking.ID_Medico = this.id_utente.toString();

      if (this.booking.ID_Categoria) {
        this.filtraVisitePerReparto();
      }

      this.aggiornaOrariDisponibili();
    }
  }

  async caricaDatiIniziali() {
    try {
      const res = await fetch("http://localhost:8081/dati-form");
      const tuttiIDati = await res.json();

      const tutteLeCategorie = tuttiIDati.filter((d: any) => d.tipo === 'categorie');
      this.visiteDisponibili = tuttiIDati.filter((d: any) => d.tipo === 'visite');

      if (this.ruolo === 'Medico') {
        const infoMedRes = await fetch(`http://localhost:8081/info-medico?id=${this.id_utente}`);
        const infoMed = await infoMedRes.json();

        if (infoMed && infoMed.ID_Reparto !== null && infoMed.ID_Reparto !== undefined) {
          this.id_reparto_medico = Number(infoMed.ID_Reparto);

          //Mostro solo le categorie dek medico
          this.categorie = tutteLeCategorie.filter((c: any) => Number(c.ID) === this.id_reparto_medico);

          this.booking.ID_Categoria = this.id_reparto_medico.toString();

          this.filtraVisitePerReparto();

          console.log("Configurazione medico completata per reparto:", infoMed.Reparto);
        } else {
          console.error("ERRORE: Il reparto '" + infoMed.Reparto + "' del medico non esiste nella tabella Categorie.");
          this.categorie = tutteLeCategorie;
        }
      } else {
        this.categorie = tutteLeCategorie;
      }
    } catch (e) {
      console.error("Errore fetch dati iniziali:", e);
    }
  } async caricaPrenotazioni() {
    try {
      const res = await fetch(`http://localhost:8081/prenotazioni?id_utente=${this.id_utente}&ruolo=${this.ruolo}`);
      const dati = await res.json();
      if (Array.isArray(dati)) {
        this.prenotazioni = dati.sort((a: any, b: any) => a.Pagato - b.Pagato);
      }
    } catch (e) { this.prenotazioni = []; }
  }

  filtraVisitePerReparto() {
    if (this.booking.ID_Categoria) {
      this.visiteFiltrate = this.visiteDisponibili.filter(v => v.ID_Categoria == this.booking.ID_Categoria);
    }
  }

  async onCategoriaChange() {
    this.booking.ID_Visita = '';
    this.booking.ID_Medico = '';
    this.mediciFiltrati = [];
    this.filtraVisitePerReparto();
    if (this.ruolo === 'Paziente' && this.booking.ID_Categoria) {
      const res = await fetch(`http://localhost:8081/medici-reparto?id_reparto=${this.booking.ID_Categoria}`);
      this.mediciFiltrati = await res.json();
    }
  }

  async aggiornaOrariDisponibili() {
    if (!this.booking.ID_Medico || !this.giornoSelezionato) return;
    const mese = (this.dataCorrente.getMonth() + 1).toString().padStart(2, '0');
    const giorno = this.giornoSelezionato.toString().padStart(2, '0');
    const dataSql = `${this.annoCorrente}-${mese}-${giorno}`;
    try {
      const res = await fetch(`http://localhost:8081/orari-occupati?idMedico=${this.booking.ID_Medico}&data=${dataSql}`);
      const occupati: string[] = await res.json();
      this.orariFiltrati = this.orariDisponibili.filter(ora => !occupati.includes(ora));
    } catch (e) { this.orariFiltrati = [...this.orariDisponibili]; }
  }

async inviaPrenotazione() {
  if (!this.giornoSelezionato || !this.orarioSelezionato || !this.booking.ID_Visita) {
    alert("Compila tutti i campi");
    return;
  }

  if (this.ruolo === 'Medico' && !this.booking.cfPaziente) {
    alert("Inserire il Codice Fiscale del paziente");
    return;
  }

  const mese = (this.dataCorrente.getMonth() + 1).toString().padStart(2, '0');
  const giorno = this.giornoSelezionato.toString().padStart(2, '0');
  const dataFormattata = `${this.annoCorrente}-${mese}-${giorno} ${this.orarioSelezionato}:00`;

  const visita = this.visiteDisponibili.find(v => v.ID == this.booking.ID_Visita);
  const medico = this.mediciFiltrati.find(m => m.ID == this.booking.ID_Medico);

  const infoPrenotazione = {
    ID_Paziente: this.ruolo === 'Paziente' ? this.id_utente : null,
    cfPaziente: this.booking.cfPaziente,
    Data_prenotazione: dataFormattata,
    ID_Categoria: this.booking.ID_Categoria,
    ID_Visita: this.booking.ID_Visita,
    ID_Medico: this.ruolo === 'Medico' ? this.id_utente : (this.booking.ID_Medico || null),
    esenzione: this.esenzione_utente,
    ID_Visita_Nome: visita ? (visita.nome || visita.Visita) : 'Visita',
    nome_medico: medico ? `${medico.Nome} ${medico.Cognome}` : 'Dr. ' + this.nome_utente
  };

  console.log("Payload inviato:", infoPrenotazione);

  if (this.ruolo === 'Paziente' && this.esenzione_utente !== '100%') {
    this.router.navigate(['/pagamento'], { state: { info: infoPrenotazione } });
  } else {
    await this.salvaPrenotazioneDiretta(infoPrenotazione);
  }
}

  async salvaPrenotazioneDiretta(payload: any) {
    try {
      const res = await fetch("http://localhost:8081/prenota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        alert("Prenotazione registrata!");
        this.giornoSelezionato = null;
        await this.caricaPrenotazioni();
      }
    } catch (e) { alert("Errore connessione"); }
  }

  vaiAlPagamento(p: any) {
    this.router.navigate(['/pagamento'], {
      state: {
        info: {
          ...p,
          giaEsistente: true,
          ID_Paziente: this.id_utente,
          Data_prenotazione: p.Data_prenotazione,
          ID_Medico: p.ID_Medico,
          ID_Visita_Nome: p.Visita,
          esenzione: this.esenzione_utente
        }
      }
    });
  }

  async disdici(idPaziente: any, dataSql: any, idMedico: any) {
    if (!idPaziente || !idMedico) {
      alert("Errore: Dati appuntamento incompleti. Ricarica la pagina.");
      console.error("Dati mancanti:", { idPaziente, idMedico, dataSql });
      return;
    }

    if (!confirm("Annullare l'appuntamento?")) return;

    try {
      const url = `http://localhost:8081/prenotazione?idPaziente=${idPaziente}&data=${encodeURIComponent(dataSql)}&idMedico=${idMedico}`;

      const res = await fetch(url, { method: "DELETE" });

      if (res.ok) {
        alert("Appuntamento annullato con successo");
        await this.caricaPrenotazioni();
      } else {
        const err = await res.json();
        alert("Errore durante la cancellazione: " + err.error);
      }
    } catch (e) {
      console.error("Errore connessione:", e);
      alert("Errore di connessione al server");
    }
  }



  logout() {
    localStorage.clear();
    this.router.navigate(['/login']);
  }
}