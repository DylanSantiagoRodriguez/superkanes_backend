# Chat contextual de historia clínica

Ajuste conversacional: «qué tiene» se interpreta como orientación exploratoria; reconocer datos presentes, proponer hasta tres posibilidades respaldadas y pedir como máximo dos aclaraciones relevantes. No exigir listas de estudios ni diagnóstico previo para orientar. No inventar posibilidades si el corpus carece de respaldo. Conservar restricciones farmacológicas.

Minimizar: botón SVG menos oculta el drawer sin borrar preguntas, respuestas, borrador de pregunta ni consulta en curso. Reabrir desde botón flotante restaura el estado de la misma historia. Limpiar chat sigue siendo explícito. Recarga/cambio de historia no persiste conversaciones.

Corrección solicitada: métricas/casos en columna izquierda independiente del chat; mensajes del usuario a la derecha con fondo primario, asistente a la izquierda; acciones SVG accesibles. Las preguntas descriptivas sobre el borrador se responden aunque la recuperación esté vacía, con citas literales del contexto verificadas en servidor. Inferencias clínicas siguen requiriendo bibliografía; no confundir hechos escritos con diagnóstico confirmado.

Ampliación solicitada: control Ampliar/Reducir (480/900 px, limitado al viewport), costo estimado USD y latencia por respuesta mediante headers del servidor. Incluir tráfico del chat en `/metrics`. Mostrar casos recuperados únicos por artículo, orden de recuperación híbrida, extracto y similitud semántica, separados de citas efectivamente utilizadas. La similitud no equivale a confianza diagnóstica. Sin casos disponibles, mostrar estado vacío.

## Hechos y alcance autorizado
El usuario solicita un botón inferior derecho exclusivamente al crear/editar historias, que abre un panel derecho con conversación. Cada envío toma el borrador actual, campos y documento, sin guardar. Autoriza ampliar la constitución para orientación farmacológica fundamentada, sin prescripción automática.

## Decisiones
Reutilizar autenticación y organización de Superkanes y verificación profesional del agente. Endpoint adicional de chat; mantener consultas anteriores. Conversación y contexto solo en memoria; limpiar al cambiar paciente/editor/organización. No enviar IDs, datos de tutores ni credenciales como contexto. Texto libre puede contener datos sensibles: informar antes de enviar. No llamadas al modelo hasta pulsar Enviar. Contexto nuevo prevalece sobre mensajes previos. No truncar silenciosamente documentos grandes; informar límite.

Información farmacológica se presenta como bibliografía, no como pauta prescrita. Dosis requieren peso, especie, edad, alergias, medicación y estado renal/hepático, además de fuente revisada; corpus actual no revisado obliga a abstenerse de dosificación. Pedir datos ausentes. Mantener citas, limitaciones e incertidumbre.

## Aceptación
- Crear y editar muestran botón; lectura cerrada y otros módulos no.
- Cambios sin guardar, incluidos documentos Tiptap, se reflejan en la próxima consulta.
- Preguntas sucesivas conservan contexto conversacional acotado, sin persistirlo.
- Autorización requerida en cada llamada; errores visibles, envío único, cierre con teclado y retorno de foco.
- No guardar historias, prescribir ni cambiar estados desde el chat.
- Compilación/lint y pruebas del contrato, evidencia y límites.
# Ajuste de continuidad conversacional

## Contexto completo de la ficha (solo local, pendiente de despliegue)

El contexto de cada envío combina valores actuales del formulario, selecciones resueltas mediante API autorizada y texto del documento sin guardar. Incluye nombre/código de mascota, especie, raza, sexo, nacimiento, esterilización y demás datos disponibles de la ficha, así como sede, cita y nombres seleccionados de tutor/profesional. No enviar UUID internos, credenciales ni contactos/documentos personales de humanos. Los campos vacíos actuales prevalecen sobre valores guardados. Cambiar mascota reinicia el chat y no mezcla pacientes. Si una referencia no puede resolverse, indicar que no está disponible sin inventar datos. Preguntas descriptivas sobre nombre de mascota, datos de ficha o atención están dentro del alcance, aunque falte bibliografía. No ampliar a temas ajenos. Conservar todos los fragmentos del contexto, incluidos valores cortos. No modificar Azure hasta nueva indicación del usuario.

Corrección de alcance: solo responder consultas veterinarias y ayuda con historias clínicas. Ante preguntas ajenas (por ejemplo, aritmética sin relación clínica, política o programación), devolver un aviso breve de alcance sin resolverlas ni adjuntar casos o citas. En solicitudes mixtas responder únicamente la parte veterinaria. El contexto clínico existente no convierte una pregunta ajena en pertinente; conservar seguimientos clínicos breves como «¿y desde cuándo?». Sustituye la admisión anterior de preguntas generales.

La respuesta atiende la pregunta actual; el historial aporta contexto, no obliga a continuar el tema anterior. No repetir reseña del paciente, hipótesis ni preguntas pendientes salvo petición explícita o cambio relevante. Las posibilidades se ofrecen solo ante consultas diagnósticas. Las referencias de un mismo documento se agrupan. Se conservan validación de citas y bloqueo de pautas farmacológicas no verificadas. Las consultas sin evidencia reciben una limitación breve y pertinente, sin una lista fija de requisitos farmacológicos.

