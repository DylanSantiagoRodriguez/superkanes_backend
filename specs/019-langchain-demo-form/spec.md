# LangChain y formulario de demostración

Solicitud: integrar LangChain en el agente y alinear el formulario de prueba con el formulario principal. Solo las lecturas necesarias para alimentar este formulario podrán consultar el backend; no se autorizan escrituras desde la demo.

Primera parte independiente: usar interfaces de modelo, mensajes y herramientas de langchain-core en el chat, conservar cliente instrumentado, costo y latencia, tres llamadas máximas, citas verificadas y las tres herramientas de solo lectura. Desactivar trazas externas incluso si el entorno las habilita. No alterar contrato HTTP ni validaciones clínicas.

Pendiente de aclaración: los registros que debe ofrecer el formulario público (fixtures DEMO o registros privados con sesión). No exponer registros privados anónimamente ni sustituir permisos. La implementación de las lecturas depende de esta decisión.

## Formulario principal (solicitud reiterada)
Reutilizar RecordEditor para nueva atención con documento y chat temporal. Lecturas del backend mediante sesión existente y organización autorizada; perfil/catálogo para establecer permisos y únicamente relaciones del formulario (mascota, tutor, sede, cita, profesional, especie, raza, vínculo mascota-tutor). No montar paneles de resumen. Sin guardar atención, revisión ni crear mascotas/tutores desde la prueba. El acceso a registros requiere login; se conserva autorización de backend. No cambiar contratos ni exponer registros anónimamente.
