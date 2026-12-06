# 022 — Detalle visible y navegación al recargar

Solicitud: corregir Ver detalle fuera del viewport y conservar ubicación al refrescar.
Hecho: atenciones/revisiones usan dialog open sin showModal; navegación solo en memoria.
Decisión: usar diálogo modal nativo con scroll, cierre por botón/Escape y foco nativo. Recordar sección, recurso y detalle por usuario/organización en sessionStorage; recordar organización autorizada del usuario. Solo identificadores, nunca documentos, tokens ni borradores. No modifica API, permisos, datos ni historias cerradas. Al restaurar, consultar catálogo y registro mediante API autorizada; fallo visible y cierre posible. Storage bloqueado no impide navegar.
Aceptación: detalles clínicos visibles en desktop/móvil, Escape cierra; refrescar conserva sección/recurso/detalle; cierre no reabre al refrescar; usuarios y organizaciones aislados. Build, lint y regresión de navegador con fixtures sintéticos. Sin deployed.
