import type { AppInstance } from '../../types/app'
import { Type } from '@sinclair/typebox'
import { equipmentCatalog, exerciseCatalog } from './catalog'

export async function contentRoutes(app: AppInstance): Promise<void> {
  app.get(
    '/equipment',
    {
      schema: {
        querystring: Type.Object({ q: Type.Optional(Type.String({ maxLength: 80 })) }),
      },
    },
    async (request) => {
      const query = request.query.q?.trim().toLowerCase() || ''
      const items = query
        ? equipmentCatalog.filter((item) => [item.name, item.en, item.summary, ...item.keywords]
          .some((value) => value.toLowerCase().includes(query)))
        : equipmentCatalog
      return { items }
    },
  )

  app.get('/exercises', async () => ({ items: exerciseCatalog }))
}
