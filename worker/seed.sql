-- Real content. Photos are the 21 WhatsApp samples (img/01.jpg..21.jpg): replace the files before the event.
-- Existing DB: first run  ALTER TABLE questions ADD COLUMN hint TEXT NOT NULL DEFAULT '';
DELETE FROM photos WHERE question_id IN ('q4', 'n5');
DELETE FROM questions WHERE id IN ('q1', 'q2', 'q3', 'q4', 'n1', 'n2', 'n3', 'n4', 'n5');
INSERT INTO questions (id, text, hint, type, position) VALUES
  ('n1', 'Quem foi o jovem mais acolhedor?', 'Quem se esforça para que todos se sintam em casa?', 'text', 1),
  ('n2', 'Quem foi o jovem mais disponível para servir?', 'Quem mais te inspirou com o seu serviço a Deus este ano?', 'text', 2),
  ('n3', 'Quem foi o jovem mais competitivo?', 'Quem leva cada jogo, quebra-gelo e dinâmica mesmo a sério?', 'text', 3),
  ('n4', 'Quem está mais natalício hoje?', 'Olha à tua volta: quem está mais vestido a rigor para a nossa festa de Natal?', 'text', 4),
  ('n5', 'Qual foi o melhor personagem do desfile do retiro?', 'Agora é a tua vez de escolher! Desliza pelas fotos e escolhe a tua favorita.', 'photo', 5);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p1', 'Foto 1', 'img/01.jpg', 1);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p2', 'Foto 2', 'img/02.jpg', 2);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p3', 'Foto 3', 'img/03.jpg', 3);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p4', 'Foto 4', 'img/04.jpg', 4);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p5', 'Foto 5', 'img/05.jpg', 5);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p6', 'Foto 6', 'img/06.jpg', 6);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p7', 'Foto 7', 'img/07.jpg', 7);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p8', 'Foto 8', 'img/08.jpg', 8);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p9', 'Foto 9', 'img/09.jpg', 9);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p10', 'Foto 10', 'img/10.jpg', 10);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p11', 'Foto 11', 'img/11.jpg', 11);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p12', 'Foto 12', 'img/12.jpg', 12);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p13', 'Foto 13', 'img/13.jpg', 13);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p14', 'Foto 14', 'img/14.jpg', 14);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p15', 'Foto 15', 'img/15.jpg', 15);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p16', 'Foto 16', 'img/16.jpg', 16);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p17', 'Foto 17', 'img/17.jpg', 17);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p18', 'Foto 18', 'img/18.jpg', 18);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p19', 'Foto 19', 'img/19.jpg', 19);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p20', 'Foto 20', 'img/20.jpg', 20);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p21', 'Foto 21', 'img/21.jpg', 21);
