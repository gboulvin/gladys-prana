# Prana

Controle su ventilación Prana con recuperación de calor desde Gladys, en local: velocidades de los ventiladores, modos, temperatura, humedad, CO2, COV y presión. Sin cuenta ni nube: la integración habla directamente con la unidad por su red doméstica.

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **Prana** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Asigne una dirección IP fija a su unidad Prana en el router.
2. Abra la pestaña **Configuración**, introduzca la **dirección IP** y guarde.
3. Use **Probar la conexión** para comprobar que la unidad responde.
4. Opcional: el **intervalo de actualización** (mínimo un minuto) y el **umbral de alerta de CO2** (1000 ppm por defecto).

## Uso

Abra la pestaña **Descubrimiento** y añada la unidad. Aporta:

- las velocidades de los ventiladores de **impulsión** y **extracción** (0 apaga un ventilador);
- los modos **Auto**, **Auto+**, **Invierno**, **Noche**, **Boost**, **Calefactor** y **Ventiladores unidos** (una Prana Neo no tiene Boost ni Calefactor);
- el **brillo de la pantalla** (0 a 6);
- los sensores de su modelo: temperatura interior y exterior, humedad, CO2, COV y presión del aire.

## Escenas y paneles

**Disparadores**: _Umbral de CO2 superado_ (una sola vez cuando el nivel cruza el umbral de la configuración), _Modo cambiado_ (mando, app o unidad; filtrable por modo) y _Unidad inaccesible_.

**Acciones**: _Ajustar un modo_, _Ajustar la velocidad_ (impulsión, extracción o ambos) y _Leer la unidad ahora_, que devuelve CO2, temperatura y humedad a las siguientes acciones de la escena.

**Widget**: _Ventilación Prana_ muestra en directo CO2, temperatura y humedad, la conexión y las velocidades, con botones de Noche y Boost.

## Ayuda

¿Una duda o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-prana/issues).
