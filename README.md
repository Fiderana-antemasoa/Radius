# RADIUS

Application de gestion des employés, équipes et congés avec React, TypeScript, ASP.NET Core 8 et PostgreSQL.

## Démarrage

1. Créer le projet et la base PostgreSQL dans Neon.
2. Coller l’URL PostgreSQL Neon dans `backend/backend/.env`, après `DATABASE_URL=`.
3. Depuis `backend/backend`, lancer `dotnet run`. En environnement de développement, Swagger est disponible sur `http://localhost:5211/swagger`.
4. Depuis `frontend`, lancer `npm run dev`. L’API utilisée par défaut est `http://localhost:5211/api` ; elle peut être modifiée avec `VITE_API_URL`.

Au démarrage, le backend crée les tables manquantes. Pour une base `radius` déjà initialisée avec l’ancienne table `Employees`, il ajoute aussi la colonne `TeamId` et crée `Teams` et `LeaveRequests` sans supprimer les employés existants. Aucune création manuelle de table n’est nécessaire.

## Schéma PostgreSQL

### `Employees`

| Colonne | Type | Règles | Valeurs / description |
| --- | --- | --- | --- |
| `Id` | `integer` | Clé primaire, identité générée | Identifiant automatique |
| `FirstName` | `varchar(80)` | Obligatoire | Prénom |
| `LastName` | `varchar(80)` | Obligatoire | Nom |
| `Email` | `varchar(180)` | Obligatoire, unique | Adresse e-mail |
| `Phone` | `varchar(30)` | Obligatoire en base, vide autorisé | Téléphone |
| `Department` | `varchar(100)` | Obligatoire | Département |
| `Position` | `varchar(120)` | Obligatoire | Poste |
| `HireDate` | `date` | Obligatoire | Date d’arrivée, format `YYYY-MM-DD` |
| `Status` | `text` | Obligatoire | `Actif`, `Congé` ou `Inactif` |
| `TeamId` | `integer` | Facultatif, référence `Teams.Id` | Équipe affectée ; `NULL` si aucune équipe |

L’index unique `IX_Employees_Email` empêche les e-mails en double.

### `Teams`

| Colonne | Type | Règles | Valeurs / description |
| --- | --- | --- | --- |
| `Id` | `integer` | Clé primaire, identité générée | Identifiant automatique |
| `Name` | `varchar(100)` | Obligatoire, unique | Nom de l’équipe |
| `Description` | `varchar(400)` | Obligatoire, chaîne vide autorisée | Rôle ou mission de l’équipe |
| `CreatedAt` | `timestamp with time zone` | Obligatoire | Date de création, renseignée par l’API |

Les employés sont liés à une équipe par `Employees.TeamId`. Un employé appartient à une seule équipe au maximum. Supprimer une équipe conserve les employés et remet leur `TeamId` à `NULL`.

### `LeaveRequests`

| Colonne | Type | Règles | Valeurs / description |
| --- | --- | --- | --- |
| `Id` | `integer` | Clé primaire, identité générée | Identifiant automatique |
| `EmployeeId` | `integer` | Obligatoire, référence `Employees.Id` | Employé concerné |
| `StartDate` | `date` | Obligatoire | Premier jour de congé |
| `EndDate` | `date` | Obligatoire, supérieure ou égale à `StartDate` | Dernier jour de congé |
| `Reason` | `varchar(500)` | Obligatoire | Motif de la demande |
| `Status` | `varchar(20)` | Obligatoire | `En attente`, `Approuvée` ou `Refusée` |
| `CreatedAt` | `timestamp with time zone` | Obligatoire | Date de création, renseignée par l’API |

L’API refuse les demandes dont la période chevauche une demande en attente ou approuvée. Supprimer un employé supprime aussi ses demandes de congé.

## Routes principales

- Employés : `GET/POST /api/employees`, `GET/PUT/DELETE /api/employees/{id}`
- Équipes : `GET/POST /api/teams`, `PUT/DELETE /api/teams/{id}`
- Congés : `GET/POST /api/leave-requests`, `PATCH /api/leave-requests/{id}/status`, `DELETE /api/leave-requests/{id}`
- Vue d’ensemble : `GET /api/dashboard`

## Connexion administrateur

Les routes de l’API requièrent une session administrateur. Le backend émet un cookie d’authentification `HttpOnly`, valable 8 heures ; l’option « Se souvenir de moi » prolonge la session jusqu’à 14 jours. Les identifiants ne sont pas enregistrés dans le dépôt : configure-les dans l’environnement avant de démarrer le backend.

Exemple PowerShell, dans le terminal qui lance l’API :

```powershell
$env:Admin__Username = 'admin'
$env:Admin__Password = 'remplacer-par-un-secret-long'
dotnet run
```

L’écran de connexion est affiché tant qu’aucune session valide n’existe. La déconnexion invalide le cookie et renvoie à cet écran.

## Configuration Neon

Le backend lit `DATABASE_URL` depuis `backend/backend/.env`. Le fichier `.env` est ignoré par Git ; un exemple est fourni dans `backend/backend/.env.example`. Colle l’URL de connexion Neon complète sur la ligne `DATABASE_URL=`, sans guillemets. Les URL `postgresql://` ou `postgres://` sont converties automatiquement au format Npgsql et utilisent TLS selon les paramètres de l’URL (TLS est requis par défaut).

Au premier démarrage avec la base Neon vide, le backend crée automatiquement `Employees`, `Teams` et `LeaveRequests`, ainsi que les colonnes et index nécessaires. Il conserve aussi les données existantes lorsqu’il ajoute les tables à une base déjà initialisée.

Le jeu de démonstration se trouve dans `backend/backend/Database/neon-seed.sql`. Il crée le schéma au besoin et ajoute de façon idempotente 7 équipes, 15 employés et 6 demandes de congé. Si l’API ne peut pas atteindre Neon depuis l’environnement local, exécute ce fichier dans le SQL Editor Neon.
