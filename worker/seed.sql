-- Real content. Photos: the 14 final retreat parade pictures with the title baked in (img/NN.jpg, NN = number in the parade list). Label = "who - character".
-- Existing DB: first run  ALTER TABLE questions ADD COLUMN hint TEXT NOT NULL DEFAULT '';
DELETE FROM photos WHERE question_id IN ('q4', 'n5');
DELETE FROM questions WHERE id IN ('q1', 'q2', 'q3', 'q4', 'n1', 'n2', 'n3', 'n4', 'n5');
INSERT INTO questions (id, text, hint, type, position) VALUES
  ('n1', 'Quem foi o jovem mais acolhedor?', 'Quem se esforça para que todos se sintam em casa?', 'text', 1),
  ('n2', 'Quem foi o jovem mais disponível para servir?', 'Quem mais te inspirou com o seu serviço a Deus este ano?', 'text', 2),
  ('n3', 'Quem foi o jovem mais competitivo?', 'Quem leva cada jogo, quebra-gelo e dinâmica mesmo a sério?', 'text', 3),
  ('n4', 'Quem está mais natalício hoje?', 'Olha à tua volta: quem está mais vestido a rigor para a nossa festa de Natal?', 'text', 4),
  ('n5', 'Qual foi o melhor personagem do desfile do retiro?', 'Agora é a tua vez de escolher! Desliza pelas fotos e escolhe a tua favorita.', 'photo', 5);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p2', 'Nikolas - Simão o Zelote', 'img/02.jpg', 1);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p5', 'Manu - Rainha Ester', 'img/05.jpg', 2);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p6', 'Marta - Marta', 'img/06.jpg', 3);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p7', 'Yasmin - Miriam', 'img/07.jpg', 4);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p9', 'Natacha - Damarís', 'img/09.jpg', 5);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p10', 'Raquel Santos', 'img/10.jpg', 6);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p11', 'Raquel Lagos - Marta', 'img/11.jpg', 7);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p18', 'Doriane - Hagar', 'img/18.jpg', 8);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p20', 'João - João Batista', 'img/20.jpg', 9);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p21', 'Noé e os animais', 'img/21.jpg', 10);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p22', 'Graciete - Mulher do Fluxo de Sangue', 'img/22.jpg', 11);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p24', 'Alexandre - Simão Pedro', 'img/24.jpg', 12);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p25', 'Moisés e as Águas', 'img/25.jpg', 13);
INSERT INTO photos (question_id, id, label, url, position) VALUES ('n5', 'p26', '3 Rainhas Magas', 'img/26.jpg', 14);
