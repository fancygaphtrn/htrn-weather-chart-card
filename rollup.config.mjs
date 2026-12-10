import { nodeResolve } from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';
// Claude 2026-12-09: lets main.js import the version from package.json
import json from '@rollup/plugin-json';
import serve from 'rollup-plugin-serve';
import copy from 'rollup-plugin-copy';

const dev = !!process.env.ROLLUP_WATCH;

const serveopts = {
  contentBase: ['./dist'],
  host: '0.0.0.0',
  port: Number(process.env.PORT) || 5050,
  allowCrossOrigin: true,
  headers: {
    'Access-Control-Allow-Origin': '*',
  },
};

export default {
  input: 'src/main.js',
  output: {
    file: 'dist/htrn-weather-chart-card.js',
    format: 'es',
    sourcemap: dev,
  },
  plugins: [
    nodeResolve(),
    json(),
    copy({
      targets: [
        { src: 'src/icons/*', dest: 'dist/icons' },
        { src: 'src/icons2/*', dest: 'dist/icons2' },
      ],
    }),
    ...(dev ? [serve(serveopts)] : [terser()]),
  ],
};
