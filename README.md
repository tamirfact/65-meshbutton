# Mesh Gradient Button Component

A beautiful button component with an animated mesh gradient background, using the same shader code and noise generation as the main mesh gradient project.

## Features

- **Animated Mesh Gradient**: Smoothly animated gradient colors using WebGL shaders
- **Noise Effects**: Optional noise overlay matching the original implementation
- **Fully Customizable**: Colors, animation speed, noise settings, and more
- **Lightweight**: Self-contained component with no external dependencies (except WebGL)

## Usage

### Basic Usage

```html
<button class="mesh-button" id="myButton">
    <span class="button-text">Click Me</span>
</button>

<script type="module">
    import './app.js';
    
    const button = document.getElementById('myButton');
    new MeshGradientButton(button, {
        colors: {
            tl: '#ff6b6b',
            tr: '#4ecdc4',
            bl: '#45b7d1',
            br: '#96ceb4'
        },
        animated: true,
        noiseEnabled: true
    });
</script>
```

### Options

- `colors`: Object with `tl`, `tr`, `bl`, `br` color values (hex strings)
- `animated`: Boolean, whether to animate the gradient (default: `true`)
- `noiseEnabled`: Boolean, enable noise overlay (default: `true`)
- `noiseType`: String, `'blackwhite'` or `'colors'` (default: `'blackwhite'`)
- `noiseAlgorithm`: String, `'random'`, `'perlin'`, or `'simplex'` (default: `'random'`)
- `noiseSize`: Number, noise size (default: `20`)
- `noiseOpacity`: Number, noise opacity 0-1 (default: `0.5`)
- `noiseWrap`: Number, noise wrap amount 0-1 (default: `1.0`)
- `animationSpeed`: Number, animation speed multiplier (default: `0.002`)
- `colorSpace`: String, `'rgb'`, `'oklab'`, `'hsl'`, or `'lch'` (default: `'rgb'`)
- `rainbowIntensity`: Number, rainbow effect intensity (default: `1`)

## Files

- `index.html` - Demo page with example buttons
- `styles.css` - Button styling
- `app.js` - Main component code with shaders and WebGL rendering

## How It Works

The component uses WebGL shaders to render the mesh gradient exactly as in the main project:
- Radial basis function (RBF) warping for smooth color transitions
- Animated warp points and color control points
- Noise generation using the same algorithms (random, Perlin, Simplex)
- Color space interpolation (RGB, OKLAB, HSL, LCH)

The gradient is rendered to a canvas element positioned absolutely behind the button text, creating a seamless animated background effect.

