## Qué modelo elegir según cada etapa del rediseño

-   **Para planificar el sistema de diseño y componentes.** Usa **Qwen4 Max** o **Kimi K3.1 Pro**. Tienen mayor capacidad de razonamiento para analizar tu estructura actual, definir tokens de color, tipografías y reorganizar vistas complejas (como el catálogo, carrito o checkout) sin romper la lógica existente. [[1](https://opencode.ai/es/console/go), [2](https://opencode.ai/console/go)]
-   **Para maquetar y ajustar estilos día a día.** Usa **DeepSeek V4.1 Flash**. Es el modelo con mayor cuota mensual en el plan Go ($100 de límite mensual frente a los $15-$60 de los modelos más pesados), lo que te permite pedir decenas de iteraciones de CSS, Tailwind o componentes hasta dejar el diseño pulido sin quedarte sin saldo. [[1](https://atomicbot.ai/blog/opencode-go), [2](https://www.webreactiva.com/modelos/para/opencode-go), [3](https://opencode.ai/console/go)]
-   **Para tareas visuales rápidas o microinteracciones.** **GLM-5.3-Flash** o **MiniMax M3.1 Flash** son alternativas muy ágiles y con límites amplios para pulir estados hover, responsividad y detalles puntuales. [[1](https://opencode.ai/console/go), [2](https://atomicbot.ai/blog/opencode-go)]

|       Modelo         |Mejor uso en tu rediseño                          |Límite mensual (Plan Go)                         |
|----------------|-------------------------------|-----------------------------|
|**DeepSeek V4.1 Flash**	|	Maquetación continua, ajustes de CSS/Tailwind e iteración rápida.	| $100 (~43,300 req. / 5h)|
|**GLM-5.3-Flash**|Componentes responsivos y ajustes visuales secundarios.|$60 (~6,320 req. / 5h)
|**Kimi K3.1 Pro**|Reestructuración de layouts complejos y revisión de código.|$60 (~588 req. / 5h)
|**Qwen4 Max**|Arquitectura inicial, definición de paleta y sistema de diseño.|$15 (~463 req. / 5h)



### Cómo funciona el límite de $100 en tu plan de $10 USD


En OpenCode Go, pagas una tarifa plana de $10 USD al mes y recibes hasta $100 USD en consumo equivalente de tokens si usas DeepSeek V4.1 Flash. Es un multiplicador de valor: nunca te van a cobrar más de los $10 USD de tu suscripción (a menos que actives manualmente la opción Extra Usage y cargues saldo prepago aparte).

Para que tu plan rinda todo el mes, debes tener en cuenta tres reglas clave sobre cómo se calcula ese cupo:

• Se divide en tres ventanas de tiempo. No puedes gastar los $100 de golpe. El sistema limita tu consumo al 20% cada 5 horas ($20 en DeepSeek), al 50% por semana ($50) y al 100% al mes ($100). Si alcanzas el tope de 5 horas, la herramienta pausa las peticiones de pago hasta que se reinicie esa ventana (puedes seguir usando los modelos gratuitos mientras esperas).

• El porcentaje es compartido entre todos los modelos. El límite funciona como una barra única del 0% al 100%. Si usas $15 en un modelo pesado cuyo tope mensual es $15 (como Qwen4 Max o Kimi K3.1 Pro), habrás consumido el 100% de tu cuota mensual y ya no te quedará saldo para usar DeepSeek ese mes. En cambio, gastar $15 en DeepSeek solo consume el 15% de tu barra mensual.

• Monitorea tu saldo en tiempo real. Ejecuta el comando **/usage** dentro de la terminal de OpenCode para ver exactamente qué porcentaje llevas consumido y cuánto falta para el próximo reinicio.