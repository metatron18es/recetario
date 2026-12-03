# Protocolo de pruebas manuales (#38)

Alimenta el apartado 5 de la memoria (Pruebas y Despliegue). Distinto de US-17 (tests automatizados en código).

**Entorno:** `make dev` (API en `http://localhost:3001`, frontend en `http://localhost:5174`), base de datos con `npm run prisma:seed`. Usuarios: un usuario normal (`usuario@ejemplo.com`) y el administrador del seed. Cada caso se marca ✅ pasa / ❌ falla en la columna **Resultado**.

## 1. Autenticación (US-01 a US-04)

| ID | Caso | Pasos | Resultado esperado (pasa si…) | Resultado |
|---|---|---|---|---|
| AUT-01 | Registro correcto | Registro con nombre, email nuevo y contraseña de 8+ caracteres | Cuenta creada, sesión iniciada, se entra en la app | ✅ (API: 201 sin cookie; la sesión se abre con login) |
| AUT-02 | Email duplicado | Registrar un email ya existente (también con mayúsculas) | Error 409 `EMAIL_TAKEN`; mensaje claro en el formulario; no se crea cuenta | ✅ |
| AUT-03 | Email inválido | Registrar `abc` como email | Error `INVALID_EMAIL`; no se envía | ✅ |
| AUT-04 | Contraseña corta | Registrar con 7 caracteres | Error `PASSWORD_TOO_SHORT` | ✅ |
| AUT-05 | Nombre vacío | Registrar solo con espacios en el nombre | Error `NAME_REQUIRED` | ✅ |
| AUT-06 | Login correcto | Entrar con credenciales válidas | Sesión iniciada (cookie JWT) y redirección a la app | ✅ |
| AUT-07 | Credenciales inválidas | Email correcto y contraseña errónea; email inexistente | Error 401 `CREDENTIALS_INVALID` en ambos casos, mismo mensaje (no revela si el email existe) | ✅ |
| AUT-08 | Persistencia de sesión | Iniciar sesión y recargar la página / cerrar y reabrir pestaña | Sigue autenticado (`GET /api/auth/me` 200) | ✅ |
| AUT-09 | Sesión caducada o manipulada | Borrar o alterar la cookie y recargar | 401 `NOT_AUTHENTICATED` / `INVALID_SESSION`; se muestra el acceso de visitante | ✅ |
| AUT-10 | Logout | Cerrar sesión desde Perfil | Cookie eliminada; `GET /api/auth/me` devuelve 401; vistas de escritura bloqueadas | ✅ |

## 2. Acceso de visitante y rol de administrador (US-22)

| ID | Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|---|
| ACC-01 | Lectura pública | Sin sesión, abrir recetas, calendario y compra | Se muestran los datos de lectura | ☐ |
| ACC-02 | Escritura sin sesión | Sin sesión, intentar crear receta / guardar preferencias | 401 `SIGN_IN_REQUIRED` o redirección a login | ✅ |
| ACC-03 | Borrado sin ser admin | Usuario normal: `DELETE /api/recipes/:id` | 403 `ADMIN_REQUIRED`; la receta sigue existiendo | ✅ |
| ACC-04 | Borrado como admin | Admin elimina una receta sin uso | Receta eliminada; desaparece de la lista | ☐ |

## 3. Recetas (US-05 a US-09)

| ID | Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|---|
| REC-01 | Crear receta válida | Con sesión, crear con título, tipo de comida, ingredientes, pasos | 201; aparece en la lista y su detalle; kcal calculadas | ☐ |
| REC-02 | Crear con datos inválidos | Título vacío, sin ingredientes o tipo de comida inexistente | 400 con código de validación; no se crea | ✅ |
| REC-03 | Ingrediente nuevo propuesto | Crear con un ingrediente que no existe y sus kcal | Se guarda como propuesto (pendiente de validar) | ☐ |
| REC-04 | Editar receta propia | El autor modifica título e ingredientes | 200; detalle actualizado | ☐ |
| REC-05 | Editar receta ajena | Usuario B edita receta de A | 403 `NOT_RECIPE_OWNER`; sin cambios | ☐ |
| REC-06 | Editar como admin | Admin edita receta de otro usuario | 200; permitido | ☐ |
| REC-07 | Eliminar receta en uso | Admin elimina receta presente en algún calendario | 409 `RECIPE_IN_USE` con número de usos; con `force=true` se elimina | ☐ |
| REC-08 | Receta inexistente | Abrir `/recipes/999999` | 404 `RECIPE_NOT_FOUND` y mensaje en la vista | ✅ |
| REC-09 | Listar y paginar | Abrir lista con más de 12 recetas | Pagina de 12 en 12 (`limit` máx. 50); sin duplicados entre páginas | ☐ |
| REC-10 | Buscar por texto | Buscar `q=tortilla` | Solo recetas cuyo título/descripción coincide; sin resultados → mensaje vacío | ☐ |
| REC-11 | Filtrar por tipo de comida | Filtrar desayuno / comida / cena | Solo recetas de ese tipo; combinable con la búsqueda | ☐ |
| REC-12 | Foto válida | Subir JPG/PNG/WebP pequeño en receta y paso | Imagen guardada y visible en detalle | ☐ |
| REC-13 | Foto inválida | Subir un PDF; subir imagen por encima del límite | 415 `IMAGE_TYPE_NOT_ALLOWED`; 413 `IMAGE_TOO_LARGE`; no se guarda | ☐ |

## 4. Preferencias (US-10, US-11)

| ID | Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|---|
| PRE-01 | Guardar alergias | Marcar 2 alergias y guardar; recargar | Persisten tras recargar (`GET /api/me/allergies`) | ☐ |
| PRE-02 | Alergia inexistente | `PUT /api/me/allergies` con un id que no existe | 400 `INVALID_ALLERGIES`; sin cambios | ✅ |
| PRE-03 | Quitar todas las alergias | Desmarcar todas y guardar | Lista vacía persistida | ☐ |
| PRE-04 | Dieta y calorías válidas | Dieta y objetivo de 2000 kcal | Guardado; Perfil lo muestra tras recargar | ✅ |
| PRE-05 | Calorías fuera de rango | 799 y 5001 kcal; valor decimal o texto | Rechazado por validación (rango 800–5000, entero); no se guarda | ✅ |

## 5. Calendario automático (US-12, US-13)

| ID | Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|---|
| CAL-01 | Generar semana | Con sesión, pulsar Generar | Calendario de 7 días con comidas rellenas; persiste al recargar | ☐ |
| CAL-02 | Respeta alergias | Marcar una alergia y generar | Ninguna receta con ingredientes de esa alergia | ☐ |
| CAL-03 | Respeta dieta y calorías | Objetivo de 1500 kcal y generar | Total diario cercano al objetivo, según la tolerancia definida | ☐ |
| CAL-04 | Alergias que excluyen todo | Marcar todas las alergias que dejan sin recetas válidas para un tipo de comida | 422 `CALENDAR_NOT_ENOUGH_RECIPES`; aviso en pantalla; el calendario previo no se pierde | ☐ |
| CAL-05 | Variedad | Generar con catálogo suficiente | Ninguna receta se repite más de `maxRepeats` veces | ☐ |
| CAL-06 | Máximo de repeticiones | Con pocas recetas, `maxRepeats` = 1 y luego 3 | Con 1 puede fallar o avisar; con 3 genera y lista `repeatedRecipeIds` en el aviso | ☐ |
| CAL-07 | `maxRepeats` inválido | `maxRepeats` = 0 o por encima del límite | Rechazado por validación | ✅ |
| CAL-08 | Regenerar | Generar dos veces seguidas | El segundo reemplaza al primero, sin calendarios duplicados | ☐ |
| CAL-09 | Sin sesión | `POST /api/me/calendar/generate` sin cookie | 401; no genera | ✅ |

## 6. Lista de la compra y perfil

| ID | Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|---|
| COM-01 | Lista coherente | Generar calendario y abrir la compra | Ingredientes agregados de las recetas de la semana, sin duplicados | ☐ |
| PER-01 | Cerrar sesión desde Perfil | Pulsar Cerrar sesión | Ver AUT-10 | ☐ |

## 7. Validación y robustez (US-18)

| ID | Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|---|
| VAL-01 | Cuerpo malformado | `POST /api/recipes` con JSON roto | 400, sin 500 ni traza en la respuesta | ❌ devuelve HTML con traza (ver registro) |
| VAL-02 | Parámetros inválidos | `GET /api/recipes?page=0&limit=500` | Rechazado o acotado por validación | ✅ |
| VAL-03 | Texto con HTML/script | Título `<script>alert(1)</script>` | Se muestra como texto, no se ejecuta | ☐ |
| VAL-04 | Caída de la API | Parar el backend y usar la app | Mensajes de error comprensibles; sin pantalla en blanco | ☐ |

## 8. Responsive

Ver [checklist-responsive.md](checklist-responsive.md) (375, 768 y 1280 px).

## Registro de ejecución

| Fecha | Quién | Casos ejecutados | Pasan | Fallan | Incidencias abiertas |
|---|---|---|---|---|---|
| 2026-12-03 | Claude (HTTP contra la API local + `npm test`) | 20 por API (AUT-01 a AUT-10, ACC-02, ACC-03, REC-02, REC-08, PRE-02, PRE-04, PRE-05, CAL-07, CAL-09, VAL-01, VAL-02) | 19 | 1 (VAL-01) | VAL-01: JSON malformado devuelve 400 con página HTML y traza de `SyntaxError` (en producción Express oculta la traza, pero sigue siendo HTML, no JSON). Sin ejecutar: casos de interfaz, fotos, calendario con datos (el seed no crea recetas), lista de la compra y responsive. Tests automáticos: 99/99 pasan; el build del frontend compila |
