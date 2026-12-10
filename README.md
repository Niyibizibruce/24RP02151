# RP Musanze FYP Portal (Node.js + Express + MySQL/XAMPP)

Project folder: **24RP02151** (student registration number).

## Run with XAMPP
If you ran an earlier version, open phpMyAdmin and drop the `FYP` database first. The tables changed (see below) and it is recreated automatically.

1. Open the XAMPP Control Panel and start **MySQL** (Apache is not needed).
2. In a terminal inside this folder:

       npm install
       npm start

3. Open http://localhost:3000

The app connects with the XAMPP defaults (host 127.0.0.1, user `root`, empty password) and creates the
database **FYP**, all tables and sample data on first run. You can also import `schema.sql` in phpMyAdmin
(http://localhost/phpmyadmin) and check the tables there.

If your MySQL has a password or another port, set DB_PASSWORD, DB_PORT, DB_USER or DB_HOST before `npm start`
(Windows: `set DB_PASSWORD=yourpass` then `npm start`).

## Sample staff accounts (change before real use)
- Program coordinator: program@rpmusanze.ac.rw / admin123
- Supervisor: supervisor@rpmusanze.ac.rw / super123
Students create their own accounts at /register.

## What it does
Students register and log in with registration number + password, search approved/completed projects,
submit a proposal (a warning lists similar existing projects), view / edit / delete it while Pending,
chat with the assigned supervisor, and upload dissertation + source code to complete the project.
The coordinator approves/rejects proposals and assigns the supervisor.

## Based on the RP Musanze College guide
- Registration numbers must match `YYRP#####` (e.g. 24RP02151: intake year + RP + 5-digit number). Entered in any case, stored in capitals.
- The five departments and their programmes from the guide are loaded as sample data (13 programmes). Students pick a programme when registering or submitting a proposal. Confirm the list against the current college catalogue.
- Privacy: other students only see a project's department, programme and intake year. The student's name is shown to the owner, the assigned supervisor and the coordinator.

## Database (FYP) – differences from the PDF model
- `Option` is a programme and belongs to a `Department` (Option.DepartmentCode); Department no longer holds an OptionCode.
- Project gets StudentRegNumber, SupervisorEmail and ProjectStatus (Pending/Approved/Rejected/Completed),
  replacing Supervisor.ProjectCode so one supervisor can handle many projects.
- Student gets OptionCode and PasswordHash; Option no longer points at one student.
- New tables: Coordinator, Message. Supervisor gets PasswordHash.
