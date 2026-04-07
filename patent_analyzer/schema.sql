CREATE DATABASE IF NOT EXISTS patent_analyzer;
USE patent_analyzer;

-- Users table for authentication
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Patents table for storing patent information
CREATE TABLE patents (
    id INT PRIMARY KEY AUTO_INCREMENT,
    patent_id VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    inventor VARCHAR(100) NOT NULL,
    year INT NOT NULL,
    added_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (added_by) REFERENCES users(id)
);

-- Index for faster searches
CREATE INDEX idx_patent_id ON patents(patent_id);
CREATE INDEX idx_title ON patents(title);
CREATE INDEX idx_inventor ON patents(inventor);
