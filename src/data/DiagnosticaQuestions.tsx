import type { ComponentId } from './diagnosticComponents';

export type OptionId = 'A' | 'B' | 'C' | 'D';
export type Question = { id: number; component: ComponentId; prompt: string; options: { id: OptionId; label: string }[]; correct: OptionId };
export const questions: Question[] = [
  {
    "id": 1,
    "component": "math",
    "prompt": "Evalúa la expresión numérica: -(-4)² + 2(-3)",
    "options": [
      {
        "id": "A",
        "label": "22"
      },
      {
        "id": "B",
        "label": "10"
      },
      {
        "id": "C",
        "label": "-10"
      },
      {
        "id": "D",
        "label": "-22"
      }
    ],
    "correct": "D"
  },
  {
    "id": 2,
    "component": "science",
    "prompt": "¿Cuál es la función principal de las mitocondrias en las células eucariotas?",
    "options": [
      {
        "id": "A",
        "label": "Almacenar el material genético hereditario de forma exclusiva."
      },
      {
        "id": "B",
        "label": "Sintetizar lípidos de membrana y detoxificar fármacos en el citoplasma."
      },
      {
        "id": "C",
        "label": "Producir energía química en forma de ATP mediante la respiración celular aeróbica."
      },
      {
        "id": "D",
        "label": "Realizar la fotosíntesis para sintetizar glucosa a partir de luz solar."
      }
    ],
    "correct": "C"
  },
  {
    "id": 3,
    "component": "math",
    "prompt": "Resuelve la inecuación lineal: -2x + 6 ≥ 10",
    "options": [
      {
        "id": "A",
        "label": "x ≤ 2"
      },
      {
        "id": "B",
        "label": "x ≥ 8"
      },
      {
        "id": "C",
        "label": "x ≥ -2"
      },
      {
        "id": "D",
        "label": "x ≤ -2"
      }
    ],
    "correct": "D"
  },
  {
    "id": 4,
    "component": "science",
    "prompt": "Un átomo neutro posee un número atómico Z = 17 y un número másico A = 35. ¿Cuántos protones, neutrones y electrones contiene respectivamente?",
    "options": [
      {
        "id": "A",
        "label": "17 protones, 18 neutrones y 17 electrones."
      },
      {
        "id": "B",
        "label": "35 protones, 17 neutrones y 18 electrones."
      },
      {
        "id": "C",
        "label": "17 protones, 35 neutrones y 17 electrones."
      },
      {
        "id": "D",
        "label": "18 protones, 17 neutrones y 18 electrones."
      }
    ],
    "correct": "A"
  },
  {
    "id": 5,
    "component": "abstract",
    "prompt": "Una flecha apunta inicialmente hacia el Norte. En cada paso gira 90° en sentido horario (como las manecillas del reloj). ¿Hacia qué dirección apuntará después de realizar 7 giros consecutivos?",
    "options": [
      {
        "id": "A",
        "label": "Sur."
      },
      {
        "id": "B",
        "label": "Este."
      },
      {
        "id": "C",
        "label": "Oeste."
      },
      {
        "id": "D",
        "label": "Norte."
      }
    ],
    "correct": "C"
  },
  {
    "id": 6,
    "component": "language",
    "prompt": "Identifica la figura literaria predominante en el verso: \"Sus cabellos son de oro, su mirada un relámpago en la noche\".",
    "options": [
      {
        "id": "A",
        "label": "Anáfora."
      },
      {
        "id": "B",
        "label": "Onomatopeya."
      },
      {
        "id": "C",
        "label": "Hipérbaton."
      },
      {
        "id": "D",
        "label": "Metáfora."
      }
    ],
    "correct": "D"
  },
  {
    "id": 7,
    "component": "social",
    "prompt": "En la organización territorial y constitucional del Ecuador establecida en la Constitución de 2008, ¿cuál de los siguientes principios define al Estado ecuatoriano?",
    "options": [
      {
        "id": "A",
        "label": "Monarquía parlamentaria con descentralización administrativa."
      },
      {
        "id": "B",
        "label": "Estado confesional que reconoce una única nacionalidad cultural."
      },
      {
        "id": "C",
        "label": "Estado federal con soberanía independiente en cada provincia."
      },
      {
        "id": "D",
        "label": "Estado constitucional de derechos y justicia, social, democrático, soberano, independiente, unitario, intercultural y plurinacional."
      }
    ],
    "correct": "D"
  },
  {
    "id": 8,
    "component": "social",
    "prompt": "La Revolución Industrial iniciada en Gran Bretaña a mediados del siglo XVIII provocó una profunda transformación socioeconómica caracterizada principalmente por:",
    "options": [
      {
        "id": "A",
        "label": "La sustitución del trabajo artesanal por la producción mecanizada en fábricas y el crecimiento de las ciudades."
      },
      {
        "id": "B",
        "label": "El estancamiento del comercio marítimo internacional debido al proteccionismo agrario."
      },
      {
        "id": "C",
        "label": "El retorno masivo de la población urbana hacia las labores agrícolas feudales."
      },
      {
        "id": "D",
        "label": "La abolición inmediata de todas las clases sociales en Europa Occidental."
      }
    ],
    "correct": "A"
  },
  {
    "id": 9,
    "component": "language",
    "prompt": "Lee el siguiente fragmento:\n\"Aunque la evidencia empírica respaldaba la eficacia del nuevo protocolo médico, la junta directiva postergó su implementación debido a limitaciones presupuestarias\".\n¿Cuál es la tesis o idea central que se desprende del texto?",
    "options": [
      {
        "id": "A",
        "label": "La junta directiva rechazó definitivamente el uso de evidencia empírica."
      },
      {
        "id": "B",
        "label": "Los presupuestos hospitalarios siempre priorizan la investigación sobre la práctica."
      },
      {
        "id": "C",
        "label": "La falta de recursos económicos retrasó la aplicación de un protocolo validado."
      },
      {
        "id": "D",
        "label": "El nuevo protocolo médico carecía de respaldo científico suficiente."
      }
    ],
    "correct": "C"
  },
  {
    "id": 10,
    "component": "abstract",
    "prompt": "Observa la analogía gráfica descrita:\n\"Un triángulo equilátero blanco con un punto negro en su interior es a un triángulo equilátero negro con un punto blanco en su interior, como un cuadrado blanco con una línea vertical negra es a:\"",
    "options": [
      {
        "id": "A",
        "label": "Un cuadrado blanco con una línea horizontal negra."
      },
      {
        "id": "B",
        "label": "Un cuadrado negro con una línea vertical negra."
      },
      {
        "id": "C",
        "label": "Un círculo negro con una línea vertical blanca."
      },
      {
        "id": "D",
        "label": "Un cuadrado negro con una línea vertical blanca."
      }
    ],
    "correct": "D"
  },
  {
    "id": 11,
    "component": "science",
    "prompt": "Un vehículo que parte del reposo acelera uniformemente a razón de 3 m/s² durante 4 segundos en línea recta. ¿Qué rapidez alcanza al cabo de ese tiempo?",
    "options": [
      {
        "id": "A",
        "label": "12 m/s."
      },
      {
        "id": "B",
        "label": "0.75 m/s."
      },
      {
        "id": "C",
        "label": "7 m/s."
      },
      {
        "id": "D",
        "label": "24 m/s."
      }
    ],
    "correct": "A"
  },
  {
    "id": 12,
    "component": "abstract",
    "prompt": "Identifica el término que continúa la secuencia alfanumérica:\n2A, 4C, 8E, 16G, _____",
    "options": [
      {
        "id": "A",
        "label": "32H."
      },
      {
        "id": "B",
        "label": "20I."
      },
      {
        "id": "C",
        "label": "32I."
      },
      {
        "id": "D",
        "label": "24H."
      }
    ],
    "correct": "C"
  },
  {
    "id": 13,
    "component": "social",
    "prompt": "¿Cuál fue una consecuencia directa de la crisis del cacao en el Ecuador durante la década de 1920?",
    "options": [
      {
        "id": "A",
        "label": "La consolidación definitiva del modelo agroexportador sin necesidad de reformas bancarias."
      },
      {
        "id": "B",
        "label": "La nacionalización inmediata de toda la industria petrolera amazónica."
      },
      {
        "id": "C",
        "label": "La caída de las exportaciones por plagas como la monilla y la escoba de bruja, seguida de inestabilidad política y la Revolución Juliana de 1925."
      },
      {
        "id": "D",
        "label": "El auge inmediato de la exportación bananera como principal rubro económico en 1921."
      }
    ],
    "correct": "C"
  },
  {
    "id": 14,
    "component": "language",
    "prompt": "¿Cuál de las siguientes oraciones presenta un uso correcto de las reglas de acentuación diacrítica y ortografía?",
    "options": [
      {
        "id": "A",
        "label": "Aún no se sí él vendrá a la reunión de mañana."
      },
      {
        "id": "B",
        "label": "Aun no sé si el vendrá a la reunión de mañana."
      },
      {
        "id": "C",
        "label": "Aún no sé si él vendrá a la reunión de mañana."
      },
      {
        "id": "D",
        "label": "Aun no se si el vendrá a la reunión de mañana."
      }
    ],
    "correct": "C"
  },
  {
    "id": 15,
    "component": "math",
    "prompt": "El perímetro de un jardín rectangular es de 30 metros. Además, la longitud del jardín es 3 metros más que el doble de su ancho. ¿Cuál es la longitud del jardín?",
    "options": [
      {
        "id": "A",
        "label": "15 metros."
      },
      {
        "id": "B",
        "label": "7 metros."
      },
      {
        "id": "C",
        "label": "4 metros."
      },
      {
        "id": "D",
        "label": "11 metros."
      }
    ],
    "correct": "D"
  }
];
