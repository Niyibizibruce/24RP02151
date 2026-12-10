# RP Musanze FYP Portal

A web system for managing final year projects at RP Musanze College. It stops students from submitting duplicate projects, lets the coordinator approve proposals and assign supervisors, and keeps completed projects searchable.

**Built with:** Node.js, Express, EJS, MySQL/MariaDB (XAMPP)

| | |
|---|---|
| Student | NIYIBIZI BRUCE |
| Registration number | 24RP02151 |
| Programme / Department | IT/ICT |
| Supervisor | MBONIGABA JAVAN |
| Repository | https://github.com/Niyibizibruce/24RP02151 |


## Features

**Students**
- Register and log in with registration number + password
- Search approved and completed projects
- Submit a proposal; a warning lists similar existing projects to prevent duplicates
- View, edit or delete a proposal while it is still Pending
- Chat with the assigned supervisor
- Upload the dissertation and source code to complete the project

**Program coordinator**
- Approve or reject proposals
- Assign a supervisor to each approved project

**Supervisor**
- View assigned projects and chat with students

**Privacy:** other students only see a project's department, programme and intake year. The student's name is visible to the owner, the assigned supervisor and the coordinator.

## Run it locally (XAMPP)

You need [Node.js](https://nodejs.org) and [XAMPP](https://www.apachefriends.org) installed.

1. Open the XAMPP Control Panel and start **MySQL** (Apache is not needed).
2. In a terminal inside this folder, run:

       npm install
       npm start

3. Open http://localhost:3000

On first run the app creates the `FYP` database, all tables and the sample data automatically. You can also import `schema.sql` in phpMyAdmin (http://localhost/phpmyadmin) to inspect the tables.

### Settings (environment variables)

The defaults match XAMPP (host `127.0.0.1`, user `root`, empty password). Change them only if your setup is different.

| Variable | Default | Purpose |
|---|---|---|
| `DB_HOST` | `127.0.0.1` | MySQL host |
| `DB_PORT` | `3306` | MySQL port |
| `DB_USER` | `root` | MySQL user |
| `DB_PASSWORD` | *(empty)* | MySQL password |
| `DB_NAME` | `FYP` | Database name |
| `SESSION_SECRET` | `change-me-in-production` | Secret for login sessions. Always set your own when deploying. |
| `PORT` | `3000` | Web server port |

On Windows, for example: `set DB_PASSWORD=yourpass` and then `npm start`.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Program coordinator | program@rpmusanze.ac.rw | admin123 |
| Supervisor | supervisor@rpmusanze.ac.rw | super123 |
| Student | Create your own at `/register` | |

Registration numbers must match `YYRP#####`, for example `24RP02151` (intake year + RP + 5 digits).

> **Security:** these are sample passwords for testing only. Change them before using the system for real or putting it online.

## Suggested test walkthrough

1. Register a student at `/register`.
2. Log in as the student and submit a project proposal.
3. Log out, log in as the coordinator, approve the proposal and assign the supervisor.
4. Log in as the supervisor and send a message on the project.
5. Log in as the student, reply, and upload the dissertation and source code.
6. Submit a similar proposal from another student to see the duplicate warning.

## Deploying online

The app needs a Node.js host and a MySQL database. Set the environment variables above on the host (especially the `DB_*` values and `SESSION_SECRET`). Uploaded files are stored in the `uploads/` folder, so attach persistent storage (a volume) to that folder or the files will be lost on redeploy.

## Project structure

    server.js        Express app and routes
    db.js            Database connection, setup and sample data
    schema.sql       Database tables
    views/           EJS pages
    public/          CSS
    uploads/         Uploaded dissertations and source code (not stored in Git)

## Database (FYP)

Tables: Department, Option (programme), Student, Supervisor, Coordinator, Project, Message.

Differences from the original PDF model:
- `Option` is a programme and belongs to a `Department` (`Option.DepartmentCode`). Department no longer holds an OptionCode.
- `Project` has `StudentRegNumber`, `SupervisorEmail` and `ProjectStatus` (Pending / Approved / Rejected / Completed). This replaces `Supervisor.ProjectCode`, so one supervisor can handle many projects.
- `Student` has `OptionCode` and `PasswordHash`; `Option` no longer points at one student.
- New tables: `Coordinator` and `Message`. `Supervisor` gets `PasswordHash`.

The five departments and 13 programmes are loaded from the RP Musanze College guide as sample data. Confirm them against the current college catalogue.

## Troubleshooting

- **Cannot connect to the database:** make sure MySQL is started in XAMPP, then check the `DB_*` settings.
- **Errors after upgrading from an older version:** open phpMyAdmin, drop the `FYP` database, and run `npm start` again. It is recreated automatically.
- **`npm` is not recognised:** install Node.js and open a new terminal.
