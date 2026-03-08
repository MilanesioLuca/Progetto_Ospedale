import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-pagamento',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pagamento.html',
  styleUrl: './pagamento.css'
})
export class Pagamento implements OnInit {
  infoPrenotazione: any;
  causale: string = "";

  cardData = {
    intestatario: '',
    iban: '',
    scadenza: '',
    cvv: ''
  };

  prezzoBase: number = 50.00;
  prezzoFinale: number = 50.00;
  scontoApplicato: number = 0;

  constructor(private router: Router) {
    const navigation = this.router.getCurrentNavigation();
    this.infoPrenotazione = navigation?.extras.state?.['info'];
  }

  ngOnInit() {
    if (!this.infoPrenotazione) {
      this.router.navigate(['/dashboard']);
      return;
    }
    //In base alla esenzione
    this.calcolaPrezzo();

    const timestamp = new Date().getTime();
    this.causale = `PREN-${this.infoPrenotazione.ID_Visita || 'SPEC'}-${timestamp}`;
  }

  calcolaPrezzo() {
    const esenzione = this.infoPrenotazione.esenzione || 'No';

    if (esenzione === '100%') {
      this.scontoApplicato = 100;
      this.prezzoFinale = 0.00;
    } else if (esenzione === '50%') {
      this.scontoApplicato = 50;
      this.prezzoFinale = this.prezzoBase * 0.5;
    } else {
      this.scontoApplicato = 0;
      this.prezzoFinale = this.prezzoBase;
    }
  }


  async confermaPagamento() {
    if (this.prezzoFinale > 0 && (!this.cardData.iban || this.cardData.iban.length < 10)) {
      alert("Inserire un IBAN valido per procedere al pagamento");
      return;
    }

    try {
      if (this.infoPrenotazione.giaEsistente) {
        //Caso1: pagamento di una visita già presente in dashboard
        const res = await fetch("http://localhost:8081/paga-ora", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idPaziente: this.infoPrenotazione.ID_Paziente,
            idMedico: this.infoPrenotazione.ID_Medico,
            dataPrenotazione: this.infoPrenotazione.Data_prenotazione
          })
        });

        if (res.ok) {
          alert("Pagamento registrato con successo!");
          this.router.navigate(['/dashboard']);
        } else {
          const err = await res.json();
          alert("Errore aggiornamento: " + err.error);
        }

      } else {
        // Caso 2: Nuova prenotazione creata e pagata subito
        const payload = {
          ID_Paziente: this.infoPrenotazione.ID_Paziente,
          Data_prenotazione: this.infoPrenotazione.Data_prenotazione,
          ID_Categoria: this.infoPrenotazione.ID_Categoria,
          ID_Visita: this.infoPrenotazione.ID_Visita,
          ID_Medico: this.infoPrenotazione.ID_Medico,
          esenzione: this.infoPrenotazione.esenzione,
          Pagato: 1
        };

        const res = await fetch("http://localhost:8081/prenota", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          alert("Prenotazione e pagamento effettuati con successo!");
          this.router.navigate(['/dashboard']);
        } else {
          const err = await res.json();
          alert("Errore registrazione: " + (err.error || "Dati non validi"));
        }
      }
    } catch (e) {
      console.error("Errore critico:", e);
      alert("Errore di rete o del server");
    }
  }
async pagaDopo() {
  if (this.infoPrenotazione.giaEsistente) {
    alert("Questa prenotazione è già registrata.");
    this.router.navigate(['/dashboard']);
    return;
  }

  try {
    const payload = { ...this.infoPrenotazione, Pagato: 0 };

    delete payload.ID_Visita_Nome;
    delete payload.nome_medico;
    delete payload.giaEsistente;

    const res = await fetch("http://localhost:8081/prenota", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      alert("Prenotazione registrata. Dovrai pagare " + this.prezzoFinale.toFixed(2) + "€ in clinica.");
      this.router.navigate(['/dashboard']);
    } else {
      const err = await res.json();
      alert("Errore registrazione: " + err.error);
    }
  } catch (e) {
    console.error("Errore di rete:", e);
    alert("Impossibile connettersi al server");
  }
}
  annulla() {
    this.router.navigate(['/dashboard']);
  }
}