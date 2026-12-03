<script setup lang="ts">
import TpAvatar from '../components/atoms/tp-avatar.vue'
import TpPageHeader from '../components/molecules/tp-page-header.vue'
import TpSectionHeader from '../components/molecules/tp-section-header.vue'
import TpButton from '../components/atoms/tp-button.vue'
import TpCard from '../components/atoms/tp-card.vue'
import TpChip from '../components/atoms/tp-chip.vue'
import TpInput from '../components/atoms/tp-input.vue'
import TpSelect from '../components/atoms/tp-select.vue'
import TpChipGroup from '../components/molecules/tp-chip-group.vue'
import TpNotification from '../components/molecules/tp-notification.vue'
import { computed, onMounted, ref } from 'vue'
import { useRecetarioStore } from '../stores/recetario'
import { guardarMisAlergias, guardarMisPreferencias, listarAlergias, obtenerMisAlergias, obtenerMisPreferencias } from '../lib/api'

const store = useRecetarioStore()
const opcionesAlergia = computed(() => store.alergiasDisponibles.map((a) => ({ id: a.id, label: a.nombre })))

// US-10: borrador de alergias; solo se guarda al pulsar "Guardar cambios".
const dieta = ref(store.preferencia.tipoDieta as string)
const kcal = ref(String(store.preferencia.objetivoCaloricoDiario))
const seleccion = ref<number[]>([...store.alergiasUsuario])
const propias = ref<string[]>([])
const nueva = ref('')
const error = ref('')
const guardado = ref(false)
const guardando = ref(false)

const seleccionadas = computed(() => seleccion.value.length + propias.value.length)

function alternar(id: number) {
  const i = seleccion.value.indexOf(id)
  if (i === -1) seleccion.value.push(id)
  else seleccion.value.splice(i, 1)
  guardado.value = false
}

function anadirPropia() {
  const nombre = nueva.value.trim()
  nueva.value = ''
  if (!nombre) return
  const existente = store.alergiasDisponibles.find((a) => a.nombre.toLowerCase() === nombre.toLowerCase())
  if (existente) {
    if (!seleccion.value.includes(existente.id)) seleccion.value.push(existente.id)
  } else if (!propias.value.some((p) => p.toLowerCase() === nombre.toLowerCase())) {
    propias.value.push(nombre)
  }
  guardado.value = false
}

function quitarPropia(nombre: string) {
  propias.value = propias.value.filter((p) => p !== nombre)
  guardado.value = false
}

function cancelar() {
  dieta.value = store.preferencia.tipoDieta
  kcal.value = String(store.preferencia.objetivoCaloricoDiario)
  seleccion.value = [...store.alergiasUsuario]
  propias.value = []
  nueva.value = ''
  error.value = ''
  guardado.value = false
}

async function guardar() {
  guardando.value = true
  error.value = ''
  guardado.value = false
  const objetivo = Number(kcal.value)
  if (!Number.isInteger(objetivo) || objetivo < 800 || objetivo > 5000) {
    error.value = 'El objetivo calórico debe ser un número entero entre 800 y 5000 kcal.'
    guardando.value = false
    return
  }
  try {
    store.cargarPreferenciasApi(await guardarMisPreferencias({ dietType: dieta.value, dailyCalorieGoal: objetivo }))
    const mias = await guardarMisAlergias({ allergyIds: seleccion.value, custom: propias.value })
    // Las propias ya están creadas en el catálogo: se recarga para que pasen a ser opciones normales.
    store.cargarAlergiasApi(await listarAlergias(), mias)
    cancelar()
    guardado.value = true
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se han podido guardar las alergias.'
  } finally {
    guardando.value = false
  }
}

onMounted(async () => {
  try {
    const [catalogo, mias, prefs] = await Promise.all([listarAlergias(), obtenerMisAlergias(), obtenerMisPreferencias()])
    store.cargarAlergiasApi(catalogo, mias)
    store.cargarPreferenciasApi(prefs)
    cancelar()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se han podido cargar las alergias.'
  }
})
</script>

<template>
  <div class="page">
    <tp-page-header title="Perfil y preferencias" />

    <tp-card>
      <div class="profile-row">
        <tp-avatar :size="64" :name="store.usuario.nombre" />
        <div>
          <div class="name">{{ store.usuario.nombre }}</div>
          <div class="email">{{ store.usuario.email }}</div>
        </div>
        <div class="spacer"></div>
        <tp-button variant="secondary">Cambiar foto</tp-button>
      </div>
      <div class="two-col">
        <tp-input id="nombre" label="Nombre" type="text" :model-value="store.usuario.nombre" />
        <tp-input id="email" label="Email" type="email" :model-value="store.usuario.email" />
      </div>
    </tp-card>

    <tp-card>
      <tp-section-header title="Objetivo nutricional" hint="Usamos esto para ajustar las raciones y el calendario semanal." />
      <div class="two-col">
        <tp-select id="dieta" label="Tipo de dieta" v-model="dieta" @update:model-value="guardado = false">
            <option>Omnívora</option>
            <option>Vegetariana</option>
            <option>Vegana</option>
            <option>Pescetariana</option>
          </tp-select>
        <tp-input id="kcal" label="Objetivo calórico diario" v-model="kcal" type="number" min="800" max="5000" @update:model-value="guardado = false" />
      </div>
    </tp-card>

    <tp-card>
      <tp-section-header title="Alergias e intolerancias" hint="Las recetas y el calendario excluirán automáticamente estos ingredientes." />
      <tp-chip-group :options="opcionesAlergia" :selected="seleccion" @toggle="alternar" />
      <div v-if="propias.length" class="own-list">
        <tp-chip v-for="p in propias" :key="p" selectable selected @click="quitarPropia(p)">{{ p }} ✕</tp-chip>
      </div>
      <form class="own-add" @submit.prevent="anadirPropia">
        <tp-input id="alergia-propia" label="Otra alergia o intolerancia" type="text" v-model="nueva" />
        <tp-button type="submit" variant="secondary">Añadir</tp-button>
      </form>
      <tp-notification type="warning">
        Tienes {{ seleccionadas }} limitaciones activas. Se usan para filtrar recetas y generar el calendario automático.
      </tp-notification>
    </tp-card>

    <tp-notification v-if="error" type="error">{{ error }}</tp-notification>
    <tp-notification v-if="guardado" type="success">Preferencias guardadas.</tp-notification>

    <div class="form-actions">
      <tp-button variant="secondary" :disabled="guardando" @click="cancelar">Cancelar</tp-button>
      <tp-button :disabled="guardando" @click="guardar">Guardar cambios</tp-button>
    </div>

  </div>
</template>

<style scoped>
.page {
  max-width: 760px;
}

.profile-row {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.name {
  font-family: 'Fraunces', serif;
  font-weight: 600;
  font-size: 18px;
}

.email {
  font-size: 13px;
  color: var(--ink-soft);
}

.spacer {
  flex: 1;
}

.two-col {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
}

.two-col > div {
  flex: 1 1 200px;
}

.form-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}.own-list { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.own-add { display: flex; align-items: flex-end; gap: 12px; margin-top: 12px; }
.own-add > :first-child { flex: 1; }
</style>
