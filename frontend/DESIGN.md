# DESIGN.md — Sistema E-commerce Multitenant

## Stack & Reglas Técnicas
- **Core:** React 19, Vite, TypeScript, React Router v7.
- **Estilos:** Tailwind CSS v4 (`@tailwindcss/vite`). Prohibido usar colores hexadecimales fijos en el storefront público; mapear todo vía `@theme` a variables CSS dinámicas del tenant (`--tenant-primary`, `--tenant-surface`, `--tenant-radius`, `--tenant-font`).
- **Movimiento:** Framer Motion v12 para entradas suaves (`whileInView`), transiciones de estado (`layoutId`) y drawers de carrito/filtros.
- **Iconos:** `lucide-react` con trazo uniforme (`strokeWidth={1.75}`).

## Dirección Visual
- **Storefront (Tienda pública):** Estética editorial moderna (estilo Shopify Dawn / Framer). Espaciado amplio (`py-16 md:py-24`), tarjetas de producto con `aspect-[4/5]`, hover con segunda imagen y botón de compra rápida.
- **Dashboard (Admin):** Densidad alta y limpia (estilo Linear/Vercel), bordes sutiles (`border-zinc-200`), tipografía tabular para métricas (`recharts` y `@tanstack/react-table`).
