# NoteBooks Desmos 2D Markdown Blocks

This document describes the typed calculator block syntax supported in NoteBooks notes.

## Block Variants

### `graph-2d`
```markdown
```graph-2d
y = sin(x)
y = cos(x)
%settings theme=paper
```
```
Renders a 2D graph in the embedded calculator. The source DSL is the source of truth;
live edits in the calculator can be saved back to the note's graph spec.

### `graph-3d`
```markdown
```graph-3d
@surface: z = x^2 + y^2
%view x=(-5,5) y=(-5,5)
```
```
Renders a 3D surface. The `%view` directive sets the visible x/y ranges.

### `scientific`
```markdown
```scientific
2 + 2
sin(pi/4)
```
```
Evaluates scientific expressions. Supports trig, hyperbolic, log/exp, constants.

### `dsl`
```markdown
```dsl
%preset myline color=#14748a lineWidth=2
@f: sin(x)
@g [use=myline]: cos(x)
```
```
Evaluates Desmos 2D DSL with sliders and styled curves. `%preset` defines style attributes.

### `data`
```markdown
```data
csv: ./data.csv
plot: scatter
x: time
y: value
colorBy: category
colormap: viridis
```
 ```
Imports tabular data and renders a scatter plot. Supports `csv`, `npy` formats with
`plot: scatter|histogram|boxplot|violin|ecdf|contour|streamplot|quiver`.
Directives:
- `csv: path` or `npy: path` — data source
- `plot: type` — plot type (scatter, histogram, boxplot, violin, ecdf, contour, streamplot, quiver)
- `x: field`, `y: field` — coordinate fields
- `colorBy: field` — color grouping
- `colormap: name` — color map (viridis, plasma, inferno, etc.)
- `table: name` — named table reference

## Legacy Support
- `desmos` and `desmos3d` block types still work but emit a console warning:
  `Warning: 'desmos' block type is deprecated. Use 'graph-2d' or 'dsl' instead.`
- `%options` from legacy blocks are parsed but not applied (use the new `%settings` syntax instead)

## Block Syntax Reference

### `%settings` Directive (new)
```
%settings theme=paper
%settings xAxis=ticks
%settings yAxis=label
%settings colormap=viridis
%settings width=400
%settings height=300
```
Applies to all block types. Recognized themes: `paper`, `night`, `monochrome`.

### `%view` Directive (3D only)
```
%view x=(-5,5) y=(-5,5)
%view z=(-10,10)
```
Sets the visible range for 3D surfaces.

### `%preset` Directive (DSL only)
```
%preset myline color=#14748a lineWidth=2
%preset mycurve color=#c45a3d lineStyle=dashed
```
Defines style presets that can be referenced via `@variableName [use=myline]`.

### `%cycle` Directive (DSL only)
```
%cycle colors=viridis
%cycle colors=plasma style= alternate
```
Cycles through colors (and optionally line styles) for successive expressions. Recognized color colormaps: `viridis`, `plasma`, `inferno`, `magma`, `cividis`, `turbo`, `hot`, `cool`, `spring`, `summer`, `autumn`, `winter`, `gray`, `bone`, `copper`, `jet`, `rainbow`, `gnuplot`, `gnuplot2`, `twilight`, `twilight_shifted`. When `style= alternate`, line styles cycle through solid, dashed, dotted.

### `%animate` Directive (DSL only)
```
%animate slider=a frames=60 fps=30
```
Enables animation of slider `a` with 60 frames at 30 fps. The slider must be defined in the DSL source.

### `%export` Directive (DSL only)
```
%export svg=figure.pdf size=180x110mm
```
Exports the current figure as SVG or PDF with physical dimensions. Supported formats: `svg`, `pdf`. Size format: `WxHmm` (width and height in millimeters).

### `%table` Directive (data only)
```
%table name csv=./data.csv
```
Defines a named table from a CSV file. The `name` reference can be used in `%import` or DSL expressions. Supports `csv` and `npy` sources.

### `%import` Directive (data only)
```
%import npy=./data.npy
```
Imports a NumPy `.npy` file as a named table reference. Can be combined with `%table` to define the table source.

### `%point3`, `%vector`, `%surface` Directives (3D native)
```
%point3 mypoint x=1 y=2 z=3
%vector myvec x=0 y=0 u=1 v=1
%surface mysurface z=x^2+y^2
```
Native 3D directives: `%point3` defines a 3D point with x/y/z coordinates, `%vector` defines a 3D vector with x/y components and u/v direction components, `%surface` defines a 3D surface expression.

## Block Variants

### `graph-2d`
```markdown
```graph-2d
y = sin(x)
y = cos(x)
%settings theme=paper
```
```
Renders a 2D graph in the embedded calculator. The source DSL is the source of truth; live edits in the calculator can be saved back to the note's graph spec.

### `graph-3d`
```markdown
```graph-3d
@surface: z = x^2 + y^2
%view x=(-5,5) y=(-5,5)
```
```
Renders a 3D surface. The `%view` directive sets the visible x/y ranges.

### `scientific`
```markdown
```scientific
2 + 2
sin(pi/4)
```
```
Evaluates scientific expressions. Supports trig, hyperbolic, log/exp, constants.

### `dsl`
```markdown
```dsl
%preset myline color=#14748a lineWidth=2
@f: sin(x)
@g [use=myline]: cos(x)
```
```
Evaluates Desmos 2D DSL with sliders and styled curves. `%preset` defines style attributes. `%cycle`, `%animate`, `%export` also supported.

### `data`
```markdown
```data
csv: ./data.csv
plot: scatter
x: time
y: value
colorBy: category
colormap: viridis
```
```
Imports tabular data and renders a scatter plot. Supports `csv`, `npy` formats with `plot: scatter|histogram|boxplot|violin|ecdf|contour|streamplot|quiver`. Directives:
- `csv: path` or `npy: path` — data source
- `plot: type` — plot type (scatter, histogram, boxplot, violin, ecdf, contour, streamplot, quiver)
- `x: field`, `y: field` — coordinate fields
- `colorBy: field` — color grouping
- `colormap: name` — color map (viridis, plasma, inferno, etc.)
- `table: name` — named table reference

## Legacy Support
- `desmos` and `desmos3d` block types still work but emit a console warning:
  `Warning: 'desmos' block type is deprecated. Use 'graph-2d' or 'dsl' instead.`
- `%options` from legacy blocks are parsed but not applied (use the new `%settings` syntax instead)

## Block Syntax Reference (condensed)

### `%settings` Directive (all block types)
```
%settings theme=paper
%settings xAxis=ticks
%settings yAxis=label
%settings colormap=viridis
%settings width=400
%settings height=300
```
Recognized themes: `paper`, `night`, `monochrome`.

### `%view` Directive (3D only)
```
%view x=(-5,5) y=(-5,5)
%view z=(-10,10)
```
Sets the visible range for 3D surfaces.

### `%preset` Directive (DSL only)
```
%preset myline color=#14748a lineWidth=2
%preset mycurve color=#c45a3d lineStyle=dashed
```
Defines style presets that can be referenced via `@variableName [use=myline]`.

### `%cycle` Directive (DSL only)
```
%cycle colors=viridis
%cycle colors=plasma style= alternate
```
Cycles through colors (and optionally line styles) for successive expressions.

### `%animate` Directive (DSL only)
```
%animate slider=a frames=60 fps=30
```
Enables animation of slider `a` with 60 frames at 30 fps.

### `%export` Directive (DSL only)
```
%export svg=figure.pdf size=180x110mm
```
Exports the current figure as SVG or PDF with physical dimensions.

### `%table` Directive (data only)
```
%table name csv=./data.csv
```
Defines a named table from a CSV file.

### `%import` Directive (data only)
```
%import npy=./data.npy
```
Imports a NumPy `.npy` file as a named table reference.

### `%point3`, `%vector`, `%surface` Directives (3D native)
```
%point3 mypoint x=1 y=2 z=3
%vector myvec x=0 y=0 u=1 v=1
%surface mysurface z=x^2+y^2
```
Native 3D directives for point, vector, and surface definitions.

## Migration Guide
- **Old:** ```desmos y = x^2``` → **New:** ```graph-2d y = x^2```
- **Old:** ```desmos3d z = x^2 + y^2``` → **New:** ```graph-3d z = x^2 + y^2```
- **Old:** ```scientific 2+2``` → **New:** ```scientific 2+2``` (unchanged)
- **Old:** ```dsl @f: sin(x)``` → **New:** ```dsl @f: sin(x)``` (unchanged, but `%preset` now supported)
- **Old:** ```data csv: notes.csv plot: scatter x: time y: value``` → **New:** ```data csv: notes.csv plot: scatter x: time y: value``` (unchanged, but `colormap` and new plot types now supported)

## Migration Guide
- **Old:** ```desmos y = x^2``` → **New:** ```graph-2d y = x^2```
- **Old:** ```desmos3d z = x^2 + y^2``` → **New:** ```graph-3d z = x^2 + y^2```
- **Old:** ```scientific 2+2``` → **New:** ```scientific 2+2``` (unchanged)
- **Old:** ```dsl @f: sin(x)``` → **New:** ```dsl @f: sin(x)``` (unchanged, but `%preset` now supported)
- **Old:** ```data csv: notes.csv plot: scatter x: time y: value``` → **New:** ```data csv: notes.csv plot: scatter x: time y: value``` (unchanged, but `colormap` now supported)

## Notes
- Each block in a note gets a stable hash based on its source; the live Graph Spec
  is stored per-block and can be saved/loaded via the calculator's UI.
- The note's DSL source remains the single source of truth; blocks are rendered from
  that source, and changes carried forward via the Graph Spec.
- Embed mode must match the block type: `graph-2d`/`graph-3d` use `"2d"`/`"3d"` 
  embed mode; `scientific` uses `"scientific"`; `dsl` uses `"dsl"`; `data` uses `"data"`.