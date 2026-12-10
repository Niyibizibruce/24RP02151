-- RP Musanze FYP Portal. Import in phpMyAdmin, or let the app run it automatically.
CREATE DATABASE IF NOT EXISTS FYP CHARACTER SET utf8mb4;
USE FYP;
CREATE TABLE IF NOT EXISTS Department (DepartmentCode VARCHAR(20) PRIMARY KEY, DepartmentName VARCHAR(100) NOT NULL);
CREATE TABLE IF NOT EXISTS `Option` (OptionCode VARCHAR(20) PRIMARY KEY, OptionName VARCHAR(100) NOT NULL,
  DepartmentCode VARCHAR(20) NOT NULL, FOREIGN KEY (DepartmentCode) REFERENCES Department(DepartmentCode));
CREATE TABLE IF NOT EXISTS Student (StudentRegNumber VARCHAR(20) PRIMARY KEY, StudentFirstName VARCHAR(60) NOT NULL,
  StudentLastName VARCHAR(60) NOT NULL, StudentGender VARCHAR(10), StudentEmail VARCHAR(120) NOT NULL UNIQUE,
  StudentPhoneNumber VARCHAR(20) NOT NULL UNIQUE, OptionCode VARCHAR(20), PasswordHash VARCHAR(100) NOT NULL,
  FOREIGN KEY (OptionCode) REFERENCES `Option`(OptionCode));
CREATE TABLE IF NOT EXISTS Supervisor (SupervisorEmail VARCHAR(120) PRIMARY KEY, SupervisorFirstName VARCHAR(60) NOT NULL,
  SupervisorLastName VARCHAR(60) NOT NULL, SupervisorPhoneNumber VARCHAR(20), PasswordHash VARCHAR(100) NOT NULL);
CREATE TABLE IF NOT EXISTS Coordinator (CoordinatorEmail VARCHAR(120) PRIMARY KEY, CoordinatorName VARCHAR(100) NOT NULL, PasswordHash VARCHAR(100) NOT NULL);
CREATE TABLE IF NOT EXISTS Project (ProjectCode INT AUTO_INCREMENT PRIMARY KEY, ProjectName VARCHAR(200) NOT NULL,
  ProjectProblems TEXT NOT NULL, ProjectSolutions TEXT NOT NULL, ProjectAbstract TEXT NOT NULL,
  ProjectDissertation VARCHAR(255), ProjectSourceCodes VARCHAR(255), OptionCode VARCHAR(20),
  StudentRegNumber VARCHAR(20) NOT NULL, SupervisorEmail VARCHAR(120),
  ProjectStatus VARCHAR(20) NOT NULL DEFAULT 'Pending', CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (OptionCode) REFERENCES `Option`(OptionCode),
  FOREIGN KEY (StudentRegNumber) REFERENCES Student(StudentRegNumber),
  FOREIGN KEY (SupervisorEmail) REFERENCES Supervisor(SupervisorEmail));
CREATE TABLE IF NOT EXISTS Message (MessageId INT AUTO_INCREMENT PRIMARY KEY, ProjectCode INT NOT NULL,
  SenderName VARCHAR(100) NOT NULL, SenderRole VARCHAR(20) NOT NULL, Body TEXT NOT NULL, CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ProjectCode) REFERENCES Project(ProjectCode) ON DELETE CASCADE);
