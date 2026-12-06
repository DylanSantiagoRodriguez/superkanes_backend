# Evidencia — 4 de diciembre de 2026

Ajuste de orientación general: prompt pide posibilidades respaldadas, reconoce peso/raza disponibles y evita exigir estudios previos. 37 pruebas clínicas aprobadas. Prueba sintética con Azure reconoció 8 kg y raza y ofreció posibilidades, pero resultó extensa e incluyó una opción que reconocía sin respaldo; se reforzaron instrucciones de concisión y exclusión de tales opciones. Estos controles de prompt no garantizan exactitud clínica. Agente reiniciado.

Minimización: acción explícita SVG menos reutiliza ocultación del drawer, conserva estado React de mensajes/pregunta y peticiones en curso. Reabrir desde botón flotante; limpiar es independiente. Build Node 24 aprobado y frontend local actualizado. No persistencia tras recarga o cambio de editor. Verificación mediante inspección de ciclo de estado; sin prueba visual.

Corrección de diseño/contexto: métricas y casos en columna izquierda con scroll propio; conversación a la derecha, burbujas diferenciadas y acciones SVG con etiquetas accesibles. Se eliminó la abstención prematura al no recuperar artículos: preguntas descriptivas pueden responder con citas exactas del borrador, verificadas en servidor. Nueva regresión con vómito/estornudos y cero hits. 37 pruebas clínicas aprobadas; build Node 24 aprobado; lint cero errores/advertencias. Frontend y agente reiniciados. Verificación visual no realizada.

Ampliación del drawer: control ampliar/reducir, métricas por respuesta provenientes de la traza del servidor y casos recuperados deduplicados. `/metrics` agrega ahora llamadas del chat. Compilación Node 24 y 36 pruebas clínicas aprobadas. Costo estimado según tarifas configuradas, no factura; latencia de servidor incluye autorización y modelo. Las abstenciones sin recomendaciones muestran lista vacía. No se realizó validación visual.

Implementado ClinicalChat en RecordEditor (creación atención con historia y edición/creación de revisión) y Consultation cuando permite editar borrador. Panel derecho no modal, botón inferior derecho, Escape/cierre y retorno de foco. Conversación en memoria, máximo diez turnos enviados; snapshot de valores actuales y extracción de texto Tiptap al pulsar Enviar. Cambio de paciente/atención/revisión desmonta el chat. Especie confirmada explícitamente; no inferida de IDs. No lectura automática de otras historias ni guardado desde el chat.

Endpoint adicional `/clinical/chat`, autorización profesional/organización en cada consulta, salida estructurada y pasajes literales validados. Mantiene endpoint 014. El corpus actual no habilita dosificación: explica medicamentos publicados, solicita datos y se abstiene de pautas. Controles de texto son defensa parcial y no validación clínica.

## Verificación
- `python -m pytest -o addopts= tests/clinical`: 36 pruebas aprobadas (32 anteriores y 4 nuevas).
- `docker build -t superkanes-frontend .`: TypeScript y Vite con Node 24 aprobados. Advertencia previa por tamaño del bundle.
- `docker run --rm superkanes-frontend-check npm run lint`: cero errores; una advertencia por export auxiliar, corregida eliminando export innecesario.
- Primer intento de lint con node_modules macOS montados en Linux falló por binding nativo; se corrigió usando la etapa build con dependencias Linux.
- Consulta HTTP autenticada a través de `http://127.0.0.1:5173/clinical-agent/clinical/chat` con borrador sintético: 200, respuesta, seis citas y advertencia. Sin sesión: 401. No se escribieron registros clínicos.
- `git diff --check` frontend: aprobado.
- Actualizado frontend local con `docker compose up -d --no-deps --no-build frontend`; agente Python reiniciado en modo Superkanes.

## Limitaciones
Revisión visual no realizada. Proxy Nginx configurado para el agente local del host Docker; un despliegue remoto requiere cambiar ese upstream. El caso va al proveedor Azure, sin persistencia de la aplicación; textos libres pueden contener datos personales y la interfaz lo advierte antes del envío. Contexto máximo 40.000 caracteres, pregunta 2.000, diez turnos; se rechaza un borrador excesivo sin truncarlo silenciosamente. No es acceso a toda la historia longitudinal del paciente: recibe los campos del editor abierto y documento actual. La orientación y las fuentes requieren evaluación profesional. No existe aún fuente farmacológica validada para recomendar dosis.

Se preservaron los cambios previos del editor de pantalla completa y specs 013/014.

### Continuidad y repetición — 2026-12-04
- Evidencia aportada: la conversación repetía reseña, hipótesis y preguntas incluso ante «2+2»; referencias duplicadas.
- Cambio en agente/clinical/chat.py: pregunta actual en mensaje separado de referencias, instrucciones específicas por intención, seguimientos breves, referencias agrupadas por URL y bloqueo de dosis conservado. Se elimina eco íntegro del borrador y rechazo farmacológico genérico para toda respuesta sin citas. Abstenciones y respuestas generales pueden carecer de citas; respaldo clínico sigue exigido por prompt, sin garantía semántica determinista.
- Pruebas: `/tmp/superkanes-agent-014-venv/bin/python -m pytest tests/clinical -q`: 40 pasan. Compileall clinical correcto.
- Comprobación real con datos sintéticos: detectó primero un identificador de cita inválido; se restringió el esquema a IDs existentes en el borrador. Repetición posterior: «Los síntomas escritos son vómitos y estornudos frecuentes.» y ante cambio de tema «2+2 = 4.», sin retomar acetaminofén del historial.
- Servicio local reiniciado con el código actualizado. No se modificó frontend ni se verificó visualmente el navegador. El aviso profesional fijo de interfaz se conserva; las respuestas antiguas no se reescriben. Estas comprobaciones no certifican seguridad clínica ni ausencia absoluta de repetición del modelo.

### Restricción de alcance — 2026-12-04
- Por corrección explícita del usuario, se elimina respuesta a preguntas generales ajenas a veterinaria/historias clínicas. Clasificación estructurada in_scope y sustitución en servidor por aviso fijo sin citas/casos cuando es falsa. Consultas mixtas limitadas por prompt a la parte clínica; no cambia autorización ni almacenamiento.
- Pruebas clínicas: 40 pasan desde agente; primer intento desde raíz no encontró tests/clinical y se corrigió directorio.
- Modelo real con borrador sintético: «2+2» y solicitud de código de calculadora reciben únicamente aviso de alcance; pregunta sobre síntomas sigue respondiendo «vómitos y estornudos frecuentes».
- Servicio local reiniciado (PID97080). Clasificación semántica depende del modelo; no constituye garantía universal frente a evasiones. Sin cambios frontend.

### Contexto de formulario y documento — 2026-12-04
- `buildClinicalContext` resuelve referencias seleccionadas con API autorizada y combina nombres/datos de mascota, sede, cita, tutor/profesional con valores actuales y documento. No envía UUID, contactos humanos ni credenciales. Una revisión obtiene la atención asociada; campos actuales, incluso vacíos, prevalecen.
- Se amplía la clasificación para reconocer nombres/datos del paciente como consultas pertinentes. Fragmentos del borrador conservan valores cortos y todo el contexto, sin el filtro mínimo de longitud usado para bibliografía.
- Verificado con Node 24: 5 pruebas de contexto, build TypeScript/Vite y lint sin errores. Python: 41 pruebas clínicas antes de añadir demo. Modelo real con contexto generado por el helper: responde «Nala DEMO», identifica «Sede DEMO Sur» y combina estornudos del formulario con vómitos del documento; rechaza 2+2.
- Activación inicial solo local, frontend reconstruido y agente reiniciado. El usuario autorizó posteriormente publicar la página pública de 017, que reutiliza estos componentes y contexto.
