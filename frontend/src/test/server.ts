import { setupServer } from 'msw/node'

// Sin handlers por defecto: cada prueba declara el contrato que necesita.
export const server = setupServer()
