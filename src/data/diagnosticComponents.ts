import { academicColors } from '../prisma';

export const components = [
  {
    "id": "math",
    "label": "Matemáticas",
    "color": academicColors.math,
    "icon": "∑",
    "topics": [
      {
        "id": "math-1",
        "label": "Números reales. Polinomios reales con coeficientes en R. Factorización."
      },
      {
        "id": "math-2",
        "label": "Funciones reales."
      },
      {
        "id": "math-3",
        "label": "Función exponencial y logarítmica."
      },
      {
        "id": "math-4",
        "label": "Función cuadrática."
      },
      {
        "id": "math-5",
        "label": "Ecuaciones."
      },
      {
        "id": "math-6",
        "label": "Intervalos e inecuaciones."
      },
      {
        "id": "math-7",
        "label": "Matrices reales de m × n."
      },
      {
        "id": "math-8",
        "label": "Vectores geométricos en el plano. El espacio vectorial R²."
      },
      {
        "id": "math-9",
        "label": "Estadística descriptiva."
      }
    ]
  },
  {
    "id": "language",
    "label": "Lengua y Literatura",
    "color": academicColors.language,
    "icon": "Aa",
    "topics": [
      {
        "id": "language-1",
        "label": "Variedades lingüísticas y cultura escrita."
      },
      {
        "id": "language-2",
        "label": "Comunicación oral e interacción social."
      },
      {
        "id": "language-3",
        "label": "Comprensión de textos."
      },
      {
        "id": "language-4",
        "label": "Producción de textos."
      },
      {
        "id": "language-5",
        "label": "Literatura y contexto."
      }
    ]
  },
  {
    "id": "social",
    "label": "Ciencias Sociales",
    "color": academicColors.social,
    "icon": "♚",
    "topics": [
      {
        "id": "social-1",
        "label": "Historia, trabajo y cultura."
      },
      {
        "id": "social-2",
        "label": "Primeras producciones del ser humano."
      },
      {
        "id": "social-3",
        "label": "Civilizaciones clásicas del mediterráneo."
      },
      {
        "id": "social-4",
        "label": "Silogística aristotélica y lógica moderna de clases."
      },
      {
        "id": "social-5",
        "label": "La Tierra; África, Europa, Asia, Oceanía."
      },
      {
        "id": "social-6",
        "label": "Capitalismo y modernidad."
      },
      {
        "id": "social-7",
        "label": "Culturas nativas de América."
      },
      {
        "id": "social-8",
        "label": "Culturas andinas, conquista española y el choque cultural."
      },
      {
        "id": "social-9",
        "label": "Identidad latinoamericana (siglos XIX y XX)."
      },
      {
        "id": "social-10",
        "label": "Teorías y sistemas económicos contemporáneos."
      },
      {
        "id": "social-11",
        "label": "Ciudadanía y derechos."
      },
      {
        "id": "social-12",
        "label": "Democracia representativa y deliberativa."
      },
      {
        "id": "social-13",
        "label": "Democracia, plurinacionalidad y las demandas sociales de pueblos y nacionalidades."
      },
      {
        "id": "social-14",
        "label": "Origen, evolución histórica y componentes del Estado."
      },
      {
        "id": "social-15",
        "label": "Nacimiento de la filosofía (naturaleza y armonía, matemática, geometría y música)."
      }
    ]
  },
  {
    "id": "science",
    "label": "Ciencias Naturales",
    "color": academicColors.science,
    "icon": "⚛",
    "topics": [
      {
        "id": "science-1",
        "label": "Origen y evolución de la vida."
      },
      {
        "id": "science-2",
        "label": "Herencia y genética."
      },
      {
        "id": "science-3",
        "label": "Diversidad biológica y conservación."
      },
      {
        "id": "science-4",
        "label": "Unidades de medida."
      },
      {
        "id": "science-5",
        "label": "Sistemas digestivo, excretor, circulatorio y respiratorio, nervioso, endócrino, osteoartromuscular e inmunológico."
      },
      {
        "id": "science-6",
        "label": "Reproducción humana."
      },
      {
        "id": "science-7",
        "label": "Los gases."
      },
      {
        "id": "science-8",
        "label": "Modelo atómico."
      },
      {
        "id": "science-9",
        "label": "Los átomos y la tabla periódica."
      },
      {
        "id": "science-10",
        "label": "El enlace químico."
      },
      {
        "id": "science-11",
        "label": "Formación de compuestos químicos."
      },
      {
        "id": "science-12",
        "label": "Compuestos orgánicos."
      },
      {
        "id": "science-13",
        "label": "Las reacciones químicas y sus ecuaciones."
      },
      {
        "id": "science-14",
        "label": "Química de disoluciones y sistemas dispersos."
      },
      {
        "id": "science-15",
        "label": "Posición y movimiento y movimiento rectilíneo."
      },
      {
        "id": "science-16",
        "label": "Movimiento en dos dimensiones."
      },
      {
        "id": "science-17",
        "label": "Leyes de Newton."
      },
      {
        "id": "science-18",
        "label": "Dinámica en dos dimensiones."
      },
      {
        "id": "science-19",
        "label": "Movimiento de proyectiles."
      },
      {
        "id": "science-20",
        "label": "Carga eléctrica."
      },
      {
        "id": "science-21",
        "label": "Circuitos eléctricos."
      },
      {
        "id": "science-22",
        "label": "El campo magnético."
      },
      {
        "id": "science-23",
        "label": "Calor y la primera y segunda ley de la termodinámica."
      },
      {
        "id": "science-24",
        "label": "El sistema solar, las estrellas, las galaxias y el Universo."
      },
      {
        "id": "science-25",
        "label": "Vectores."
      }
    ]
  },
  {
    "id": "abstract",
    "label": "Razonamiento abstracto",
    "color": academicColors.abstract,
    "icon": "◇",
    "topics": [
      {
        "id": "abstract-1",
        "label": "Semejanzas y diferencias gráficas."
      },
      {
        "id": "abstract-2",
        "label": "Analogías gráficas."
      },
      {
        "id": "abstract-3",
        "label": "Deformación de objetos."
      },
      {
        "id": "abstract-4",
        "label": "Cambio posicional de figuras."
      },
      {
        "id": "abstract-5",
        "label": "Complicación y simplificación de las formas."
      },
      {
        "id": "abstract-6",
        "label": "Figura rotativa."
      },
      {
        "id": "abstract-7",
        "label": "Transformación entre gráficos 2D y 3D."
      },
      {
        "id": "abstract-8",
        "label": "Perspectivas de objetos."
      }
    ]
  }
] as const;
export type ComponentId = (typeof components)[number]['id'];
