/* =========================================================
   CONFIGURACIÓN DEL APLICATIVO 5S
   Este es el único archivo que normalmente hay que editar.
   ========================================================= */
window.APP_CONFIG = {
  // 1) Pegue aquí la URL de la aplicación web de Google Apps Script
  //    (termina en /exec). Si se deja vacío, el aplicativo funciona en
  //    MODO DEMO: guarda en este dispositivo y el dashboard muestra datos de ejemplo.
  API_URL: "https://docs.google.com/spreadsheets/d/1bqzkp0a4Hjj1_9fEew19PjTW0N8C3jHejTox3JKrYQU/edit?gid=0#gid=0",

  // 2) Nombre que aparece en el encabezado
  NOMBRE_PROGRAMA: "Programa 5S",

  // 3) Las tiendas no se configuran: el evaluador escribe el nombre y el
  //    formulario le sugiere las tiendas que ya tienen evaluaciones registradas.

  // 4) Áreas (son las mismas en todas las tiendas)
  AREAS: ["Bodega general", "Bodega Decora", "Oficina trastienda"],

  // 5) Semáforo (porcentaje): menor que ROJO_HASTA = rojo,
  //    desde VERDE_DESDE = verde, en medio = amarillo
  SEMAFORO: { ROJO_HASTA: 60, VERDE_DESDE: 80 },

  // 6) Fotos máximas por cada S
  MAX_FOTOS_POR_S: 4,

  // 7) Escala de calificación por pregunta
  ESCALA: [0, 1, 2, 3, 4],

  // 8) Preguntas por pilar. Puede agregar, quitar o cambiar preguntas;
  //    no cambie los "id" de preguntas que ya tengan datos registrados.
  PILARES: [
    {
      id: "S1", nombre: "1S Seleccionar", jp: "Seiri",
      lema: "Distinguir entre lo que se necesita y lo que no",
      preguntas: [
        { id: "S1P1", texto: "¿Los insumos y materiales del área están en su lugar de almacenamiento? (por ejemplo, los insumos de calidad)" },
        { id: "S1P2", texto: "¿Se guarda solo mercancía en buen estado?" },
        { id: "S1P3", texto: "¿Las devoluciones y la mercancía averiada están separadas e identificadas?" },
        { id: "S1P4", texto: "¿El área está libre de riesgos de seguridad (luminarias, aire acondicionado, extractores, paredes)?" },
        { id: "S1P5", texto: "¿La zona de extintores está despejada?" }
      ]
    },
    {
      id: "S2", nombre: "2S Ordenar", jp: "Seiton",
      lema: "Un lugar para cada cosa y cada cosa en su lugar",
      preguntas: [
        { id: "S2P1", texto: "¿Las herramientas están en sus lugares asignados?" },
        { id: "S2P2", texto: "¿La mercancía está en su lugar asignado?" },
        { id: "S2P3", texto: "¿Zonas, estantes y pasillos están identificados?" }
      ]
    },
    {
      id: "S3", nombre: "3S Limpiar", jp: "Seiso",
      lema: "Limpiar y buscar formas de mantenerse limpio y organizado",
      preguntas: [
        { id: "S3P1", texto: "¿Los materiales de limpieza son fáciles de alcanzar?" },
        { id: "S3P2", texto: "¿Pisos, estantes y mercancía están libres de polvo, residuos y remanentes de empaque?" },
        { id: "S3P3", texto: "¿La basura se saca en los horarios establecidos (Aseocolba)?" }
      ]
    },
    {
      id: "S4", nombre: "4S Estandarizar", jp: "Seiketsu",
      lema: "Mantener lo logrado, igual para todos",
      preguntas: [
        { id: "S4P1", texto: "¿El sitio tiene su referencia visual 5S a la vista?" },
        { id: "S4P2", texto: "¿El sitio está igual a su referencia visual?" },
        { id: "S4P3", texto: "¿Una persona nueva encuentra lo que busca sin preguntar?" }
      ]
    },
    {
      id: "S5", nombre: "5S Disciplina", jp: "Shitsuke",
      lema: "Hacer lo acordado, aunque nadie esté mirando",
      preguntas: [
        { id: "S5P1", texto: "¿Se cumple la rutina diaria de 5 minutos 5S?" },
        { id: "S5P2", texto: "¿Se cerraron los compromisos de la autoevaluación anterior?" },
        { id: "S5P3", texto: "¿El equipo propuso al menos una idea de mejora en el período?" }
      ]
    }
  ]
};
