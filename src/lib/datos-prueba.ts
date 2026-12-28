import type { DatabaseSync } from "node:sqlite";

const CARTA: [string, string, string, string, string, string, number][] = [
  ["Entradas", "前菜", "Wantán frito", "炸云吞", "Ocho unidades rellenas de cerdo, con salsa agridulce.", "八只猪肉云吞，配酸甜酱。", 4900],
  ["Entradas", "前菜", "Arrollado primavera", "春卷", "Dos rollos crujientes de verduras y pollo.", "两条蔬菜鸡肉脆春卷。", 3900],
  ["Entradas", "前菜", "Dumplings al vapor", "蒸饺", "Seis dumplings de cerdo y cebollín.", "六只猪肉韭菜蒸饺。", 6500],
  ["Fondos", "主菜", "Pollo Kung Pao", "宫保鸡丁", "Pollo salteado con maní, ají seco y pimentón.", "鸡丁配花生、干辣椒和甜椒。", 9900],
  ["Fondos", "主菜", "Carne mongoliana", "蒙古牛肉", "Láminas de vacuno con cebollín en salsa de soya.", "牛肉片炒大葱，酱油汁。", 11500],
  ["Fondos", "主菜", "Mapo tofu", "麻婆豆腐", "Tofu suave con cerdo molido y pimienta de Sichuan.", "嫩豆腐配猪肉末和四川花椒。", 8900],
  ["Arroz y fideos", "饭面", "Arroz chaufán especial", "招牌炒饭", "Con camarón, pollo, huevo y cebollín.", "虾仁、鸡肉、鸡蛋和葱花炒饭。", 7900],
  ["Arroz y fideos", "饭面", "Fideos salteados con vacuno", "牛肉炒面", "Fideos de trigo, vacuno y brotes de soya.", "小麦面炒牛肉和豆芽。", 9200],
  ["Para tomar", "饮品", "Té de jazmín", "茉莉花茶", "Helado, 500 cc.", "冰饮，500毫升。", 2500],
];

export function sembrar(db: DatabaseSync) {
  const { n } = db.prepare("SELECT count(*) AS n FROM restaurantes").get() as { n: number };
  if (n > 0) return;

  db.prepare(
    "INSERT INTO restaurantes (id, slug, nombre, nombre_zh, telefono, direccion) VALUES (1, ?, ?, ?, ?, ?)",
  ).run(
    "wantan-supremo",
    "Wantán Supremo",
    "至尊云吞",
    "+56912345678",
    JSON.stringify({ calle: "Av. Providencia 1234", comuna: "Providencia" }),
  );
  const insertar = db.prepare(
    `INSERT INTO productos (restaurante_id, categoria, categoria_zh, nombre, nombre_zh, descripcion, descripcion_zh, precio)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const producto of CARTA) insertar.run(...producto);
}
