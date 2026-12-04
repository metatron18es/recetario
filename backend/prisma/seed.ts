// Catálogo inicial (alergias e ingredientes validados). Idempotente: se puede lanzar varias veces.
// En una base vacía los ids coinciden con los del prototipo del frontend (stores/recetario.ts).
import 'dotenv/config'
import { PrismaClient, TipoComida } from '@prisma/client'

const prisma = new PrismaClient()

const ALERGIAS = ['Gluten', 'Lactosa', 'Frutos secos', 'Huevo', 'Marisco', 'Soja', 'Pescado']

const INGREDIENTES: { nombre: string; kcal: number; dieta: string; alergias?: string[] }[] = [
  { nombre: 'Quinoa', kcal: 120, dieta: 'Vegana' },
  { nombre: 'Aguacate', kcal: 160, dieta: 'Vegana' },
  { nombre: 'Garbanzos cocidos', kcal: 164, dieta: 'Vegana' },
  { nombre: 'Tomate cherry', kcal: 18, dieta: 'Vegana' },
  { nombre: 'Lima', kcal: 30, dieta: 'Vegana' },
  { nombre: 'Aceite de oliva virgen extra', kcal: 884, dieta: 'Vegana' },
  { nombre: 'Huevo', kcal: 155, dieta: 'Vegetariana', alergias: ['Huevo'] },
  { nombre: 'Avena', kcal: 389, dieta: 'Vegana', alergias: ['Gluten'] },
  { nombre: 'Lentejas', kcal: 116, dieta: 'Vegana' },
  { nombre: 'Salmón', kcal: 208, dieta: 'Pescetariana', alergias: ['Pescado'] },
  { nombre: 'Pollo', kcal: 165, dieta: 'Omnívora' },
  { nombre: 'Hummus', kcal: 166, dieta: 'Vegana' },
]

// Recetas de ejemplo (sin autor) para que una base nueva no salga vacía. Se omiten si ya existe una con el mismo nombre.
const RECETAS: {
  nombre: string
  tipo: TipoComida
  min: number
  descripcion: string
  ingredientes: [string, number, string][]
  pasos: string[]
}[] = [
  {
    nombre: 'Bowl de quinoa y aguacate',
    tipo: 'Comida',
    min: 20,
    descripcion: 'Bowl vegano, fresco y saciante.',
    ingredientes: [['Quinoa', 100, 'g'], ['Aguacate', 1, 'ud'], ['Tomate cherry', 100, 'g'], ['Lima', 1, 'ud'], ['Aceite de oliva virgen extra', 10, 'ml']],
    pasos: ['Cuece la quinoa 15 minutos y escúrrela.', 'Corta el aguacate y los tomates cherry.', 'Mezcla todo, aliña con lima y aceite.'],
  },
  {
    nombre: 'Ensalada de garbanzos con hummus',
    tipo: 'Cena',
    min: 10,
    descripcion: 'Cena rápida, sin cocinar.',
    ingredientes: [['Garbanzos cocidos', 200, 'g'], ['Hummus', 60, 'g'], ['Tomate cherry', 100, 'g'], ['Aceite de oliva virgen extra', 10, 'ml']],
    pasos: ['Escurre y enjuaga los garbanzos.', 'Parte los tomates por la mitad.', 'Mezcla con el hummus y un chorrito de aceite.'],
  },
  {
    nombre: 'Porridge de avena',
    tipo: 'Desayuno',
    min: 10,
    descripcion: 'Desayuno caliente y sencillo.',
    ingredientes: [['Avena', 60, 'g']],
    pasos: ['Calienta la avena con agua o bebida vegetal 5 minutos.', 'Remueve hasta que espese y sirve.'],
  },
  {
    nombre: 'Tortilla francesa con aguacate',
    tipo: 'Almuerzo',
    min: 10,
    descripcion: 'Almuerzo proteico en minutos.',
    ingredientes: [['Huevo', 2, 'ud'], ['Aguacate', 0.5, 'ud'], ['Aceite de oliva virgen extra', 5, 'ml']],
    pasos: ['Bate los huevos.', 'Cuájalos en una sartén con un poco de aceite.', 'Sirve con el aguacate en láminas.'],
  },
  {
    nombre: 'Estofado de lentejas',
    tipo: 'Comida',
    min: 40,
    descripcion: 'Plato de cuchara, vegano y barato.',
    ingredientes: [['Lentejas', 150, 'g'], ['Tomate cherry', 150, 'g'], ['Aceite de oliva virgen extra', 15, 'ml']],
    pasos: ['Sofríe el tomate con el aceite.', 'Añade las lentejas y cúbrelas de agua.', 'Cuece 30 minutos a fuego medio.'],
  },
  {
    nombre: 'Salmón al horno con lima',
    tipo: 'Cena',
    min: 25,
    descripcion: 'Pescado al horno con un toque cítrico.',
    ingredientes: [['Salmón', 150, 'g'], ['Lima', 1, 'ud'], ['Aceite de oliva virgen extra', 10, 'ml']],
    pasos: ['Precalienta el horno a 200 °C.', 'Pon el salmón con aceite y zumo de lima.', 'Hornea 15 minutos.'],
  },
  {
    nombre: 'Pollo a la plancha con quinoa',
    tipo: 'Comida',
    min: 25,
    descripcion: 'Comida alta en proteína.',
    ingredientes: [['Pollo', 150, 'g'], ['Quinoa', 80, 'g'], ['Aceite de oliva virgen extra', 10, 'ml']],
    pasos: ['Cuece la quinoa 15 minutos.', 'Dora el pollo en plancha con aceite.', 'Sirve el pollo sobre la quinoa.'],
  },
  {
    nombre: 'Tostada de hummus y tomate',
    tipo: 'Merienda',
    min: 5,
    descripcion: 'Merienda rápida.',
    ingredientes: [['Hummus', 40, 'g'], ['Tomate cherry', 60, 'g']],
    pasos: ['Unta el hummus en el pan tostado.', 'Cubre con el tomate troceado.'],
  },
]

async function sembrarRecetas() {
  const ingredientes = new Map((await prisma.ingrediente.findMany()).map((i) => [i.nombre, i.id]))
  for (const r of RECETAS) {
    if (await prisma.receta.findFirst({ where: { nombre: r.nombre, usuarioId: null } })) continue
    await prisma.receta.create({
      data: {
        nombre: r.nombre,
        tipoComida: r.tipo,
        tiempoPreparacionMin: r.min,
        descripcion: r.descripcion,
        ingredientes: { create: r.ingredientes.map(([n, cantidad, unidad]) => ({ ingredienteId: ingredientes.get(n)!, cantidad, unidad })) },
        pasos: { create: r.pasos.map((texto, i) => ({ orden: i + 1, texto })) },
      },
    })
  }
}

async function main() {
  for (const nombre of ALERGIAS) await prisma.alergia.upsert({ where: { nombre }, update: {}, create: { nombre } })
  const alergias = new Map((await prisma.alergia.findMany()).map((a) => [a.nombre, a.id]))

  for (const { nombre, kcal, dieta, alergias: alergenos = [] } of INGREDIENTES) {
    const ing = await prisma.ingrediente.upsert({
      where: { nombre },
      update: {},
      create: { nombre, calorias100g: kcal, dietaMinima: dieta, validado: true },
    })
    for (const a of alergenos) {
      const alergiaId = alergias.get(a)!
      await prisma.ingredienteAlergia.upsert({
        where: { ingredienteId_alergiaId: { ingredienteId: ing.id, alergiaId } },
        update: {},
        create: { ingredienteId: ing.id, alergiaId },
      })
    }
  }
  await sembrarRecetas()
}

main().finally(() => prisma.$disconnect())
