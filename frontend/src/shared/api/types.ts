export interface MenuNode {
  privi?: number
  url?: string
  name: string
  id?: number
  lang?: string
  subPrivi?: MenuNode[]
  listSubPrivi?: MenuNode[]
}

export interface LoginResponse {
  account: string
  csrfToken: string
}

export interface Me {
  account: string
  privileges: number[]
  menu: MenuNode[]
  flags: Record<string, unknown>
  serverVersion: string
}
