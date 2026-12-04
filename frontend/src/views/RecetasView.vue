<script setup lang="ts">
import TpChip from '../components/atoms/tp-chip.vue'
import TpInput from '../components/atoms/tp-input.vue'
import TpEmptyState from '../components/molecules/tp-empty-state.vue'
import TpButton from '../components/atoms/tp-button.vue'
import TpRecipeCard from '../components/molecules/tp-recipe-card.vue'
import TpPageHeader from '../components/molecules/tp-page-header.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { MEAL_TYPES } from '@recetario/shared'
import { useRecetarioStore, type TipoComida } from '../stores/recetario'
import { sesion } from '../lib/sesion'
import { listarRecetas } from '../lib/api'

const store = useRecetarioStore()
const filtro = ref<'Todas' | TipoComida>('Todas')
const filtros: ('Todas' | TipoComida)[] = ['Todas', ...MEAL_TYPES]
const busqueda = ref('')
const cargando = ref(true)
const error = ref('')
const ids = ref<number[]>([])

// Se piden todas las recetas una sola vez (la API pagina, pero listarRecetas junta las páginas) y el filtrado
// por tipo y texto se hace en el cliente, sobre lo ya cargado: es instantáneo y no hace más peticiones.
async function cargar() {
  try {
    const lista = await listarRecetas()
    lista.forEach((r) => store.guardarRecetaApi(r))
    ids.value = lista.map((r) => r.id)
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se han podido cargar las recetas.'
  } finally {
    cargando.value = false
  }
}
onMounted(cargar)

const normalizar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

const recetasFiltradas = computed(() => {
  const texto = normalizar(busqueda.value.trim())
  const nombreIngrediente = new Map(store.ingredientes.map((i) => [i.id, normalizar(i.nombre)]))
  return ids.value
    .map((id) => store.recetas.find((r) => r.id === id))
    .filter((r) => r !== undefined)
    .filter((r) => filtro.value === 'Todas' || r.tipoComida === filtro.value)
    .filter(
      (r) =>
        !texto ||
        normalizar(r.nombre).includes(texto) ||
        r.ingredientes.some((i) => nombreIngrediente.get(i.ingredienteId)?.includes(texto)),
    )
})

// Paginación en cliente: 16 recetas por página.
const POR_PAGINA = 16
const pagina = ref(1)
const totalPaginas = computed(() => Math.max(1, Math.ceil(recetasFiltradas.value.length / POR_PAGINA)))
const recetasPagina = computed(() => recetasFiltradas.value.slice((pagina.value - 1) * POR_PAGINA, pagina.value * POR_PAGINA))
watch([busqueda, filtro], () => (pagina.value = 1))
</script>

<template>
  <div class="page">
    <tp-page-header
      title="Mis recetas"
      :subtitle="`${recetasFiltradas.length} recetas · ajustadas a tus alergias y objetivo calórico`"
    >
      <tp-button v-if="sesion" to="/recetas/nueva">+ Nueva receta</tp-button>
    </tp-page-header>

    <div class="filters">
      <tp-input v-model="busqueda" type="text" placeholder="Buscar receta o ingrediente…" aria-label="Buscar receta" class="search" />
      <tp-chip v-for="f in filtros" :key="f" selectable :selected="filtro === f" @click="filtro = f">{{ f }}</tp-chip>
    </div>

    <div class="grid">
      <tp-recipe-card v-for="receta in recetasPagina" :key="receta.id" :recipe="receta" />
    </div>

    <nav v-if="totalPaginas > 1" class="pager" aria-label="Paginación">
      <tp-button variant="secondary" :disabled="pagina === 1" @click="pagina--">Anterior</tp-button>
      <span>Página {{ pagina }} de {{ totalPaginas }}</span>
      <tp-button variant="secondary" :disabled="pagina === totalPaginas" @click="pagina++">Siguiente</tp-button>
    </nav>

    <tp-empty-state v-if="cargando">Cargando recetas…</tp-empty-state>
    <tp-empty-state v-else-if="error">{{ error }}</tp-empty-state>
    <tp-empty-state v-else-if="recetasFiltradas.length === 0">No hay recetas que coincidan con la búsqueda.</tp-empty-state>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
}

.search {
  flex: 1 1 100%;
  min-width: 0;
}

.pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 22px;
}

@media (min-width: 640px) {
  .search {
    flex-basis: 260px;
  }
}
</style>
