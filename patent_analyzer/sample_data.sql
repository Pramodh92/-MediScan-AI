USE patent_analyzer;

-- Sample users (password is 'password123' hashed)
INSERT INTO users (username, email, password_hash) VALUES
('johndoe', 'john@example.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewfVKmcDHavSY.yG'),
('janedoe', 'jane@example.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewfVKmcDHavSY.yG');

-- Sample patents
INSERT INTO patents (patent_id, title, description, inventor, year, added_by) VALUES
('US12345678', 'Artificial Intelligence Algorithm for Image Recognition', 'An advanced AI algorithm that can recognize and classify images with 99% accuracy using deep learning techniques.', 'Dr. John Smith', 2023, 1),
('US98765432', 'Smart Home Automation System', 'An IoT-based system for controlling home appliances through voice commands and mobile applications.', 'Emily Johnson', 2022, 1),
('US11223344', 'Quantum Computing Processor', 'A revolutionary quantum processor design that can perform complex calculations exponentially faster than classical computers.', 'Prof. Michael Chen', 2024, 2),
('US55667788', 'Solar Panel Efficiency Enhancement', 'A novel coating technology that increases solar panel efficiency by 25% while reducing manufacturing costs.', 'Sarah Williams', 2023, 2);
