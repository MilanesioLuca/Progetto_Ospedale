CREATE DATABASE IF NOT EXISTS ospedale;
USE ospedale;

CREATE TABLE Categorie (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    Categoria VARCHAR(100) NOT NULL
);

CREATE TABLE Visite (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    Visita VARCHAR(100) NOT NULL
);


CREATE TABLE Medici (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL,
    Cognome VARCHAR(50) NOT NULL,
    Email VARCHAR(100) UNIQUE NOT NULL,
    Password VARCHAR(255) NOT NULL,
    Reparto VARCHAR(100) NOT NULL
);

CREATE TABLE Pazienti (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL,
    Cognome VARCHAR(50) NOT NULL,
    Data_Nascita DATE NOT NULL,
    Esente VARCHAR(10),
    Codice_Fiscale CHAR(16) UNIQUE NOT NULL,
    Immagine VARCHAR(255),
    Email VARCHAR(100) UNIQUE NOT NULL,
    Password VARCHAR(255) NOT NULL
);

CREATE TABLE Amministratore (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL,
    Cognome VARCHAR(50) NOT NULL,
    Email VARCHAR(100) UNIQUE NOT NULL,
    Password VARCHAR(255) NOT NULL
);

CREATE TABLE Prenotazioni (
    ID_Paziente INT,
    Data_prenotazione DATE NOT NULL,
    ID_Categoria INT,
    ID_Visita INT,
    ID_Medico INT,
    PRIMARY KEY (ID_Paziente, Data_prenotazione, ID_Medico),
    FOREIGN KEY (ID_Paziente) REFERENCES Pazienti(ID) ON DELETE CASCADE,
    FOREIGN KEY (ID_Categoria) REFERENCES Categorie(ID),
    FOREIGN KEY (ID_Visita) REFERENCES Visite(ID),
    FOREIGN KEY (ID_Medico) REFERENCES Medici(ID)
);

ALTER TABLE Prenotazioni MODIFY COLUMN Data_prenotazione DATETIME NOT NULL;

ALTER TABLE Prenotazioni DROP PRIMARY KEY, 
ADD PRIMARY KEY (ID_Paziente, Data_prenotazione, ID_Medico);

ALTER TABLE Prenotazioni ADD COLUMN Pagato TINYINT(1) DEFAULT 0;

USE ospedale;

DROP TABLE IF EXISTS Visite;
CREATE TABLE Visite (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    Visita VARCHAR(100) NOT NULL,
    ID_Categoria INT,
    FOREIGN KEY (ID_Categoria) REFERENCES Categorie(ID)
);

ALTER TABLE Medici ADD COLUMN Confermato TINYINT(1) DEFAULT 0;