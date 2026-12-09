-- Sample content. Replace with the real questions and photos before the event.
DELETE FROM photos WHERE question_id = 'q4';
DELETE FROM questions WHERE id IN ('q1', 'q2', 'q3', 'q4');
INSERT INTO questions (id, text, type, position) VALUES
  ('q1', 'Quem é a pessoa mais engraçada?', 'text', 1),
  ('q2', 'Qual foi o melhor momento do ano?', 'text', 2),
  ('q3', 'Quem merece o prémio de melhor amigo?', 'text', 3),
  ('q4', 'Qual é a melhor foto do ano?', 'photo', 4);
INSERT INTO photos (question_id, id, label, url, position) VALUES
  ('q4', 'p1', 'Foto 1', 'img/1.jpg', 1), ('q4', 'p2', 'Foto 2', 'img/2.jpg', 2), ('q4', 'p3', 'Foto 3', 'img/3.jpg', 3);
