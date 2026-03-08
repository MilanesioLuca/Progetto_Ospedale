import { Component, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-registrazione',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './registrazione.html',
  styleUrl: './registrazione.css'
})
export class registrazione implements OnInit {
  ruolo: string = ''; 

  model = {
    nome: "",
    cognome: "",
    email: "",
    password: "",
    data_nascita: "",
    esente: "No",
    codice_fiscale: "",
    immagine: "",
    reparto: ""
  };

  listaReparti: any[] = [];

  constructor(private router: Router) { }

  ngOnInit(): void {
    this.caricaReparti();
  }

  async caricaReparti() {
    try {
      const response = await fetch('http://localhost:8081/categorie');
      if (response.ok) {
        this.listaReparti = await response.json();
      } else {
        console.error("Errore nel recupero dei reparti:", response.statusText);
      }
    } catch (err) {
      console.error("Errore di rete durante il caricamento reparti:", err);
    }
  }

  async onSubmit(f: NgForm) {
    if (f.valid) {
      const endpoint = this.ruolo === 'Paziente' ? '/registra-paziente' : '/registra-medico';

      try {
        const response = await fetch(`http://localhost:8081${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(this.model)
        });

        if (response.ok) {
          if (this.ruolo === 'Medico') {
            alert("Richiesta inviata! Potrai accedere non appena l'amministratore avrà confermato il tuo profilo.");
          } else {
            alert("Registrazione completata con successo!");
          }
          this.router.navigate(['/login']);
        } else {
          alert("Errore durante la registrazione. Controlla i dati inseriti.");
        }
      } catch (err) {
        console.error("Errore di rete:", err);
        alert("Errore di connessione al server.");
      }
    }
  }

  goToLogin() {
    this.router.navigate(['/login']);
  }
}