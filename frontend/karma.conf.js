const path = require('path');
const webpack = require('webpack');

module.exports = function (config) {
  config.set({
    basePath: __dirname,
    frameworks: ['jasmine'],
    files: [
      { pattern: 'src/**/*.spec.js', watched: false },
      { pattern: 'src/**/*.spec.jsx', watched: false }
    ],
    preprocessors: {
      'src/**/*.spec.js': ['webpack'],
      'src/**/*.spec.jsx': ['webpack']
    },
    webpack: {
      mode: 'development',
      devtool: 'inline-source-map',
      // Webhook ficticio: las pruebas espían fetch, nunca se llama a Google.
      plugins: [
        new webpack.DefinePlugin({
          'import.meta.env.VITE_GOOGLE_DRIVE_WEBHOOK_URL': JSON.stringify('https://webhook.test/drive'),
          'import.meta.env.VITE_DRIVE_SUBIR_INFORMES': JSON.stringify('true'),
          'import.meta.env.VITE_ENVIAR_INFORME_CORREO': JSON.stringify('true'),
          'import.meta.env.VITE_DRIVE_ELIMINAR_CARPETAS': JSON.stringify('true')
        })
      ],
      resolve: {
        extensions: ['.js', '.jsx', '.json'],
        // El cliente real usa import.meta.env y red: en pruebas se sustituye por un stub espiable.
        alias: {
          [path.resolve(__dirname, 'src/services/supabaseClient.js')]:
            path.resolve(__dirname, 'src/test/supabaseClientStub.js')
        }
      },
      module: {
        rules: [
          // Equivalente al `?raw` de Vite (docs/openapi.yaml en /api-docs).
          { resourceQuery: /raw/, type: 'asset/source' },
          {
            test: /\.jsx?$/,
            exclude: /node_modules/,
            use: {
              loader: 'babel-loader',
              options: {
                // Instrumenta el código fuente para medir cobertura (no las pruebas ni los helpers).
                plugins: [
                  ['istanbul', { exclude: ['**/__tests__/**', '**/*.spec.*', '**/src/test/**'] }]
                ]
              }
            }
          }
        ]
      }
    },
    webpackMiddleware: {
      stats: 'errors-only'
    },
    plugins: [
      'karma-jasmine',
      'karma-chrome-launcher',
      'karma-spec-reporter',
      'karma-webpack',
      'karma-coverage'
    ],
    reporters: ['spec', 'coverage'],
    coverageReporter: {
      dir: 'coverage',
      reporters: [
        { type: 'text-summary' },
        { type: 'html', subdir: 'html' },
        { type: 'lcovonly', subdir: '.' }
      ]
    },
    browsers: ['ChromeHeadless'],
    singleRun: true,
    concurrency: Infinity
  });
};
