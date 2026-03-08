import { Component } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'login',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class login {
  model = {
    email: "",
    password: ""
  };

  constructor(private router: Router) { }

  async onSubmit(f: NgForm) {
    if (f.valid) {
      const loginData = {
        username: this.model.email,
        password: this.model.password
      };

      try {
        const response = await fetch("http://localhost:8081/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(loginData)
        });

        if (response.ok) {
          const dati = await response.json();
          const navigazioneOk = await this.router.navigate([dati.ruolo === 'Amministratore' ? '/dashboard-amministratore' : '/dashboard']);


          console.log("Accesso effettuato:", dati);

          //Salvo la sessione
          localStorage.setItem('utente', JSON.stringify(dati));

          alert(`Benvenuto ${dati.nome}! Accesso come ${dati.ruolo}`);

          switch (dati.ruolo) {
            case 'Amministratore':
              this.router.navigate(['/dashboard-amministratore']);
              break;
            case 'Medico':
              this.router.navigate(['/dashboard']);
              break;
            case 'Paziente':
              this.router.navigate(['/dashboard']);
              break;
            default:
              this.router.navigate(['/dashboard']);
              break;


              if (!navigazioneOk) {
                console.error("Navigazione fallita! Verifica che la rotta '/dashboard' sia definita nel file app.routes.ts");
                this.router.navigate(['/']);
              }
          }

        } else {
          const errore = await response.json();
          alert(errore.error || "Credenziali errate");
        }
      } catch (err) {
        console.error("Errore di rete:", err);
        alert("Impossibile connettersi al server");
      }
    }
  }

  goToRegister() {
    this.router.navigate(['/registrazione']);
  }
}