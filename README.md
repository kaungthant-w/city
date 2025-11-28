# Procedural City Simulation

A 3D city simulation game built with Three.js where you play as Superman navigating and fighting in a procedurally generated urban environment.

## Features

- **Procedural City Generation**: Randomly generated city blocks with buildings, roads, sidewalks, parks, trees, benches, fountains, and street lamps.
- **Traffic System**: Cars that obey traffic lights and pedestrians walking on sidewalks.
- **Collectibles**: Hearts for health restoration and weapons (knife or spear) for combat.
- **Enemies**: Ground-based attackers and flying Black Supermen that spawn after defeating initial enemies.
- **Superman Mechanics**: Walking, running, jumping, and flying with cape animation.
- **Combat System**: Equip weapons and attack enemies within range.
- **Dynamic Lighting**: Directional shadows and ambient lighting for realistic visuals.
- **UI Elements**: Health display, weapon status, and enemy kill count.

## How to Run

1. Ensure you have a modern web browser that supports WebGL (e.g., Chrome, Firefox, Edge).
2. Open the `index.html` file directly in your browser.
3. The game will load and start automatically.

No additional setup or dependencies are required.

## Controls

- **Arrow Keys**: Move Superman (Up, Down, Left, Right)
- **Space**: Jump/Take off to fly, or ascend while flying
- **Shift**: Descend while flying
- **F**: Attack with equipped weapon (if available)

## Game Objective

- Navigate the city as Superman.
- Collect hearts to restore health (up to 5 hearts).
- Pick up weapons (knife or spear) to equip for combat.
- Defeat enemies by attacking them when in range.
- After killing 3 enemies, flying Black Supermen will spawn as a challenge.
- Avoid cars and enemies to prevent health loss.
- The game ends when health reaches zero.

## Technical Details

- Built with Three.js r128
- Uses OrbitControls for camera management
- Procedural generation based on a grid system
- Real-time physics for movement and collisions
- Animated models with vertex deformation for cape fluttering

## Browser Compatibility

Requires WebGL support. Tested on modern browsers. May not work on very old browsers or devices without GPU acceleration.

## Credits

- Three.js library for 3D rendering
- Inspired by classic city simulation and superhero games

## License

This project is for educational and entertainment purposes. Feel free to modify and share.