import { api } from './client'

export async function fetchCollectionPage(
  path,
  page = 1,
  perPage = 10,
  { signal, params = {} } = {}
) {
  function requestPage(pageNumber) {
    const query = new URLSearchParams({
      ...params,
      page: String(pageNumber),
      per_page: String(perPage),
    })

    return api(`${path}?${query}`, { signal })
  }

  const data = await requestPage(page)

  const lastPage = Math.max(
    1,
    data.pagination.pages
  )

  if (page > lastPage) {
    return requestPage(lastPage)
  }

  return data
}
