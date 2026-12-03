# Checklist responsive (protocolo de pruebas #38)

Breakpoints: mobile < 640 px · tablet 640–1023 px · escritorio ≥ 1024 px.
Viewports de Storybook y de prueba manual: 375, 768 y 1280 px.

Para cada vista, marcar en los tres anchos:

| Vista | 375 | 768 | 1280 | Qué comprobar |
|---|---|---|---|---|
| Shell / navegación | ☐ | ☐ | ☐ | Tab bar inferior en mobile; barra superior en tablet y escritorio; sin desbordes |
| Login / registro | ☐ | ☐ | ☐ | Formulario centrado, campos y botones accesibles sin scroll horizontal |
| Calendario | ☐ | ☐ | ☐ | Vista por día en mobile y tablet; semana completa en escritorio |
| Lista de recetas | ☐ | ☐ | ☐ | Rejilla adaptada; filtros usables; tarjetas sin recortes |
| Detalle de receta | ☐ | ☐ | ☐ | Foto, ingredientes y pasos legibles |
| Crear / editar receta | ☐ | ☐ | ☐ | Formulario y subida de fotos usables |
| Lista de la compra | ☐ | ☐ | ☐ | Lectura clara, sin desbordes |
| Perfil | ☐ | ☐ | ☐ | Cerrar sesión accesible |

Comprobaciones generales: sin scroll horizontal; objetivos táctiles ≥ 44 px; texto legible sin zoom; la tab bar no tapa contenido.
