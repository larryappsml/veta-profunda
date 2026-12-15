# Arte de Veta Profunda

El diorama de la mina y los siete iconos de inventario se crearon con Blender 4.3.2 y Cycles. El juego usa los WebP exportados, no carga Blender en el navegador.

- `mine.blend`: escena maestra editable con cámara ortográfica, pradera con árboles y flores, estratos de terracota, túneles, minerales, vías, vagonetas, perforadora, ascensor y caseta.
- `render_mine.py`: generación sin dependencias externas. Los modelos se construyen como geometría editable, con materiales e iluminación propios.

Para reconstruir todo desde la raíz del proyecto (sobreescribe los WebP y la escena generada):

```sh
blender -b -t 7 -P blender/render_mine.py
```

El héroe se exporta a 1100 × 910 px. Las vagonetas, perforadora, ascensor y minerales se exportan como iconos transparentes de 256 × 256 px.

## Mina transitable a pantalla completa

- `mine-explorable.blend`: escena maestra de cobre, editable, con cámara en perspectiva. La geometría continúa más allá de los bordes de la vista.
- `render_environment.py`: vuelve a crear las cuatro galerías originales de cobre, plata, cristal y amatista a partir de geometría, luz y materiales de Blender.

```sh
blender -b -t 7 -P blender/render_environment.py
# Opcional: renderizar una única galería (0=cobre, 1=plata, 2=cristal, 3=amatista)
blender -b -t 7 -P blender/render_environment.py -- 0
```

Las cuatro galerías se exportan como WebP verticales de 864 × 1248 px. No incluyen interfaz ni texto; el juego los superpone.

## Modelos 3D del valle explorable

`valley-models.blend` contiene 17 modelos editables, organizados en colecciones. `render_valley_models.py` genera las mallas, las convierte a triángulos y exporta `assets/valley-models.json`.

```sh
blender -b -t 4 -P blender/render_valley_models.py
```

El mapa exportado usa el nombre del modelo como clave. Cada entrada contiene tres listas planas: `positions` (metros), `colors` (RGB sRGB de pantalla entre 0 y 1) y `normals` (normales por cara, normalizables en el shader). Cada grupo de nueve componentes describe un triángulo. Y apunta hacia arriba, +Z hacia el frente, el origen horizontal está centrado y la base de cada modelo toca Y=0.

## Equipamiento del campamento y sede transitable

`camp-models.blend` contiene diez piezas originales, editables en colecciones. Se exportan con el mismo formato de triángulos, unidades y ejes que los modelos del valle a `assets/camp-models.json`.

```sh
blender -b -t 4 -P blender/render_camp_models.py
```

- `fence`: tramo modular de **2,40 m** en X, 1,10 m de altura y 0,27 m de grosor. El eje Z es la dirección de paso.
- `gate`: altura total 2,51 m; pilares en X ±1,11, ancho libre mínimo a ras de suelo 1,84 m. El centro está abierto.
- `crusher`, `furnace`, `foundry`, `stationaryDrill`, `marketStall`, `crate`, `wheelbarrow`: equipos y accesorios.
- `cabin`: construcción con interior, no un bloque sólido. Huella exterior aproximada 7,75 × 6,33 m, altura 5,05 m. La puerta, en el frente +Z, está abierta: hueco de unos 2,00 m de ancho y 2,24 m de alto; suelo interior a Y ≈ 0,10 m. Solo el modelo no implementa colisiones; el juego debe tratar los muros y el hueco de la puerta por separado.
