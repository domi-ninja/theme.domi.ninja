# Theme demo

This React and Vite project contains the demo from theme.domi.ninja with your light and dark palettes and component styles.

## Run the demo

Use Node.js 20.19+ or 22.12+. Open a terminal in the extracted folder and run:

```sh
npm install
npm run dev
```

Open the URL Vite prints. The light and dark mode switch is below the demo.

## Edit the app

- The page is in `src/App.tsx`. Demo sections are in `src/components/demo`.
- Edit `src/theme.css` to change your palette or component styles.
- The demo uses customized shadcn components in `src/components/demo-ui`. The shadcn CLI puts new components in `src/components/ui`.
- Run `npx shadcn@latest add input` to add a component, or `npm run build` to build the app into `dist`.

The demo is based on [jln13x/ui.jln.dev](https://github.com/jln13x/ui.jln.dev) and [shadcn/ui](https://ui.shadcn.com/).
