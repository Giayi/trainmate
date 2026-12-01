import { AppError, route } from '../_lib/core'

// Pages 的资源路由会把没匹配的 GET 退回 index.html，未移植的接口必须先在这里收口，
// 否则前端 fetch 到的是 200 + HTML 而不是明确的 404。
export const onRequest = route(async () => {
  throw new AppError(404, 'NOT_FOUND', '接口不存在')
})
