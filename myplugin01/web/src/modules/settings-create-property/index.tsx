import React, { useMemo, useRef, useState } from 'react'
import ReactDOM from 'react-dom'
import { Button, ConfigProvider } from '@ones-design/core'
import { lifecycle, OPProvider } from '@ones-op/bridge'
import { OPFetch } from '@ones-op/fetch'
import { env } from '@ones-op/sdk/web'
import * as XLSX from 'xlsx'
import './index.css'

type CsvEncoding = 'auto' | 'utf-8' | 'gb18030'
type CreateStatus = 'success' | 'failed' | 'skipped'

interface ImportProperty {
  rowNumber: number
  propertyName: string
  propertyTypeRaw: string
  enumOptionsRaw: string
  enumOptions: string[]
}

interface ParseResult {
  items: ImportProperty[]
  errors: string[]
  usedEncoding: 'utf-8' | 'gb18030' | ''
}

interface CreateResult {
  rowNumber: number | string
  source: 'excel' | 'preset'
  propertyName: string
  propertyType: string
  status: CreateStatus
  message: string
  fieldUUID?: string
}

interface FieldCreatePayload {
  field: {
    name: string
    type: string
    description: string
    setting?: Record<string, any>
  }
}

interface ParsedEnumCell {
  options: string[]
  setting?: Record<string, any>
  cascadePaths: string[][]
}

interface PresetFieldTemplate {
  namePrefix: string
  type: string
  descriptionTemplate: (suffix: string) => string
  setting?: Record<string, any>
}

const OPTION_COLORS = [
  { color: '#0064FF', background_color: '#E3EEFF' },
  { color: '#EB3723', background_color: '#FFEAE8' },
  { color: '#F59300', background_color: '#FFF0D9' },
  { color: '#00A865', background_color: '#D7F7EA' },
  { color: '#F25A0A', background_color: '#FFEBE0' },
]

const PRESET_SINGLE_OPTIONS = ['单选 A', '单选 B', '单选 C', '单选 D']
const PRESET_MULTI_OPTIONS = ['多选 A', '多选 B', '多选 C', '多选 D']
const PRESET_TAG_OPTIONS = ['标签 A', '标签 B', '标签 C', '标签 D']

const PRESET_CASCADE_SINGLE = [
  {
    option: { name: '四川' },
    children: [
      {
        option: { name: '成都' },
        children: [{ option: { name: '高新区' } }, { option: { name: '武侯区' } }],
      },
      {
        option: { name: '绵阳' },
        children: [{ option: { name: '三台县' } }, { option: { name: '梓潼县' } }],
      },
    ],
  },
  {
    option: { name: '重庆' },
    children: [{ option: { name: '高新区' } }, { option: { name: '经开区' } }],
  },
]

const PRESET_CASCADE_MULTI = [
  {
    option: { name: '市场部' },
    children: [
      {
        option: { name: '销售部' },
        children: [{ option: { name: '一部' } }, { option: { name: '二部' } }],
      },
      { option: { name: '运营部' } },
    ],
  },
  {
    option: { name: '研发部' },
    children: [
      { option: { name: '开发组' } },
      { option: { name: '测试组' } },
      { option: { name: '产品组' } },
      { option: { name: '运维组' } },
    ],
  },
  {
    option: { name: '行政部' },
    children: [{ option: { name: '人事' } }, { option: { name: '行政' } }],
  },
  {
    option: { name: '财务部' },
    children: [{ option: { name: '出纳' } }, { option: { name: '会计' } }],
  },
]

const PRESET_TEMPLATES: PresetFieldTemplate[] = [
  { namePrefix: '单行文本', type: 'single_line_text', descriptionTemplate: () => '这是单行文本' },
  { namePrefix: '多行文本', type: 'multi_line_text', descriptionTemplate: () => '这是多行文本' },
  { namePrefix: '富文本', type: 'richtext', descriptionTemplate: () => '这是富文本' },
  { namePrefix: '单选菜单', type: 'single_option', descriptionTemplate: () => '这是单选菜单' },
  { namePrefix: '多选菜单', type: 'multi_option', descriptionTemplate: () => '这是多选菜单' },
  {
    namePrefix: '单选引用菜单',
    type: 'ref_single_option',
    descriptionTemplate: (suffix) => `单选引用（单选菜单${suffix}）`,
    setting: { ref_field_uuid: '5cMLHgrE' },
  },
  {
    namePrefix: '多选引用菜单',
    type: 'ref_multi_option',
    descriptionTemplate: (suffix) => `这是多选引用菜单（多选菜单${suffix}）`,
    setting: { ref_field_uuid: 'DV5NvG8n' },
  },
  { namePrefix: '标签', type: 'tag', descriptionTemplate: () => '这是标签' },
  {
    namePrefix: '单选级联',
    type: 'cascade_single_option',
    descriptionTemplate: () => '这是单选级联',
    setting: { selectable_level: 'any' },
  },
  {
    namePrefix: '多选级联',
    type: 'cascade_multi_option',
    descriptionTemplate: () => '这是多选级联',
    setting: { selectable_level: 'any' },
  },
  { namePrefix: '单选迭代', type: 'single_sprint', descriptionTemplate: () => '这是单选迭代' },
  { namePrefix: '多选迭代', type: 'multi_sprint', descriptionTemplate: () => '这是多选迭代' },
  { namePrefix: '单选项目', type: 'single_project', descriptionTemplate: () => '这是单选项目' },
  { namePrefix: '多选项目', type: 'multi_project', descriptionTemplate: () => '这是多选项目' },
  { namePrefix: '日期', type: 'date', descriptionTemplate: () => '这是日期' },
  { namePrefix: '时间', type: 'datetime', descriptionTemplate: () => '这是时间' },
  { namePrefix: '浮点数', type: 'float', descriptionTemplate: () => '这是浮点数' },
  { namePrefix: '整数', type: 'integer', descriptionTemplate: () => '这是整数' },
  {
    namePrefix: '停留次数',
    type: 'stay_count',
    descriptionTemplate: () => '负责人停留次数',
    setting: { field_uuid: 'field004', field_option_uuid: 'D8niNVZK' },
  },
  {
    namePrefix: '停留时间',
    type: 'stay_time',
    descriptionTemplate: () => '负责人停留时间',
    setting: { field_uuid: 'field004', field_option_uuid: 'D8niNVZK' },
  },
  {
    namePrefix: '间隔时间',
    type: 'step_range',
    descriptionTemplate: () => '截止日期-创建时间',
    setting: {
      step_start: { field_type: 5, field_uuid: 'field013', method: null },
      step_end: { field_type: 6, field_uuid: 'field009', method: null },
    },
  },
  {
    namePrefix: '出现时间',
    type: 'appear_time',
    descriptionTemplate: () => '已完成状态最早出现时间',
    setting: { field_uuid: 'field017', method: 'first_at', field_option_uuid: 'done' },
  },
  {
    namePrefix: '计算属性',
    type: 'expression',
    descriptionTemplate: () => '常量 1+1',
    setting: {
      expression: '1+1',
      expressionForEditor: '1+1',
      dependent_fields: [],
      value_type: 'integer',
    },
  },
  { namePrefix: '单选成员', type: 'single_member', descriptionTemplate: () => '单选成员' },
  { namePrefix: '多选成员', type: 'multi_member', descriptionTemplate: () => '多选成员' },
  { namePrefix: '单选用户组', type: 'single_user_group', descriptionTemplate: () => '单选用户组' },
  { namePrefix: '多选用户组', type: 'multi_user_group', descriptionTemplate: () => '多选用户组' },
  { namePrefix: '单选部门', type: 'single_department', descriptionTemplate: () => '单选部门' },
  { namePrefix: '多选部门', type: 'multi_department', descriptionTemplate: () => '多选部门' },
  { namePrefix: '文件', type: 'multi_attachment', descriptionTemplate: () => '文件' },
  { namePrefix: '链接', type: 'hyperlink', descriptionTemplate: () => '链接' },
]

const TYPE_ALIASES: Array<[string, string]> = [
  ['singlelinetext', 'single_line_text'],
  ['单行文本', 'single_line_text'],
  ['text', 'single_line_text'],
  ['string', 'single_line_text'],

  ['multilinetext', 'multi_line_text'],
  ['多行文本', 'multi_line_text'],

  ['富文本', 'richtext'],
  ['richtext', 'richtext'],

  ['单选菜单', 'single_option'],
  ['singleoption', 'single_option'],

  ['多选菜单', 'multi_option'],
  ['multioption', 'multi_option'],

  ['标签', 'tag'],
  ['tag', 'tag'],

  ['单选级联', 'cascade_single_option'],
  ['cascadesingleoption', 'cascade_single_option'],

  ['多选级联', 'cascade_multi_option'],
  ['cascademultioption', 'cascade_multi_option'],

  ['单选迭代', 'single_sprint'],
  ['singlesprint', 'single_sprint'],

  ['多选迭代', 'multi_sprint'],
  ['multisprint', 'multi_sprint'],

  ['单选项目', 'single_project'],
  ['singleproject', 'single_project'],

  ['多选项目', 'multi_project'],
  ['multiproject', 'multi_project'],

  ['日期', 'date'],
  ['date', 'date'],

  ['时间', 'datetime'],
  ['datetime', 'datetime'],

  ['浮点数', 'float'],
  ['float', 'float'],

  ['整数', 'integer'],
  ['integer', 'integer'],
  ['int', 'integer'],

  ['单选成员', 'single_member'],
  ['singlemember', 'single_member'],

  ['多选成员', 'multi_member'],
  ['multimember', 'multi_member'],

  ['单选用户组', 'single_user_group'],
  ['singleusergroup', 'single_user_group'],

  ['多选用户组', 'multi_user_group'],
  ['multiusergroup', 'multi_user_group'],

  ['单选部门', 'single_department'],
  ['singledepartment', 'single_department'],

  ['多选部门', 'multi_department'],
  ['multidepartment', 'multi_department'],

  ['文件', 'multi_attachment'],
  ['multiattachment', 'multi_attachment'],

  ['链接', 'hyperlink'],
  ['hyperlink', 'hyperlink'],

  // 允许直接填写 API 原始类型
  ['single_line_text', 'single_line_text'],
  ['multi_line_text', 'multi_line_text'],
  ['single_option', 'single_option'],
  ['multi_option', 'multi_option'],
  ['cascade_single_option', 'cascade_single_option'],
  ['cascade_multi_option', 'cascade_multi_option'],
  ['single_sprint', 'single_sprint'],
  ['multi_sprint', 'multi_sprint'],
  ['single_project', 'single_project'],
  ['multi_project', 'multi_project'],
  ['single_member', 'single_member'],
  ['multi_member', 'multi_member'],
  ['single_user_group', 'single_user_group'],
  ['multi_user_group', 'multi_user_group'],
  ['single_department', 'single_department'],
  ['multi_department', 'multi_department'],
  ['multi_attachment', 'multi_attachment'],

  // 高级类型（需 setting）
  ['ref_single_option', 'ref_single_option'],
  ['ref_multi_option', 'ref_multi_option'],
  ['stay_count', 'stay_count'],
  ['stay_time', 'stay_time'],
  ['step_range', 'step_range'],
  ['appear_time', 'appear_time'],
  ['expression', 'expression'],
]

const SIMPLE_FIELD_TYPE_MAP: Record<string, string> = TYPE_ALIASES.reduce(
  (acc, [alias, fieldType]) => {
    acc[alias] = fieldType
    return acc
  },
  {} as Record<string, string>,
)

const normalizeCell = (value: unknown): string => {
  if (value === null || value === undefined) {
    return ''
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10)
  }
  return String(value).trim()
}

const normalizeHeader = (value: string): string => value.replace(/\s+/g, '')

const findHeaderIndex = (headers: string[], candidates: string[]): number => {
  return headers.findIndex((header) => candidates.includes(header))
}

const safeDecode = (bytes: Uint8Array, encoding: 'utf-8' | 'gb18030') => {
  try {
    return new TextDecoder(encoding).decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}

const resolveCsvEncoding = (bytes: Uint8Array, preferred: CsvEncoding): 'utf-8' | 'gb18030' => {
  if (preferred === 'utf-8' || preferred === 'gb18030') {
    return preferred
  }
  const utf8Text = safeDecode(bytes, 'utf-8')
  if (utf8Text.includes('\uFFFD')) {
    return 'gb18030'
  }
  return 'utf-8'
}

const unique = (values: string[]): string[] => {
  const result: string[] = []
  const seen = new Set<string>()
  values.forEach((value) => {
    if (!seen.has(value)) {
      seen.add(value)
      result.push(value)
    }
  })
  return result
}

const normalizeTypeToApi = (typeRaw: string, enumOptions: string[]): string | null => {
  const normalized = typeRaw.trim().toLowerCase().replace(/\s+/g, '').replace(/-/g, '_')
  if (SIMPLE_FIELD_TYPE_MAP[normalized]) {
    return SIMPLE_FIELD_TYPE_MAP[normalized]
  }
  if (SIMPLE_FIELD_TYPE_MAP[typeRaw]) {
    return SIMPLE_FIELD_TYPE_MAP[typeRaw]
  }
  if (!typeRaw && enumOptions.length > 0) {
    return 'single_option'
  }
  return null
}

const parseEnumCell = (value: string): ParsedEnumCell => {
  const trimmed = value.trim()
  if (!trimmed) {
    return { options: [], cascadePaths: [] }
  }

  // 允许在“枚举选项”单元格里写 setting JSON
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed)
      if (parsed && typeof parsed === 'object') {
        return { options: [], setting: parsed as Record<string, any>, cascadePaths: [] }
      }
    } catch {
      // ignore JSON parse error and fallback to normal split
    }
  }

  // 级联路径支持：四川>成都>高新区；重庆>高新区
  const rawParts = trimmed
    .split(/[,，;；\n\r]+/)
    .map((part) => part.trim())
    .filter((part) => part !== '')

  const cascadePaths = rawParts
    .filter((part) => part.includes('>'))
    .map((part) => part.split('>').map((node) => node.trim()).filter((node) => node !== ''))
    .filter((path) => path.length > 0)

  const options = unique(
    rawParts
      .filter((part) => !part.includes('>'))
      .flatMap((part) => part.split(/\|、/).map((item) => item.trim()))
      .filter((item) => item !== ''),
  )

  return { options, cascadePaths }
}

const buildCascadeTree = (paths: string[][]): Array<Record<string, any>> => {
  const root: any[] = []

  const upsert = (nodes: any[], path: string[], index: number) => {
    const name = path[index]
    let node = nodes.find((item) => item.option?.name === name)
    if (!node) {
      node = { option: { name } }
      nodes.push(node)
    }
    if (index < path.length - 1) {
      node.children = node.children || []
      upsert(node.children, path, index + 1)
    }
  }

  paths.forEach((path) => {
    if (path.length > 0) {
      upsert(root, path, 0)
    }
  })

  return root
}

const parseRowsToItems = (rows: unknown[][]): { items: ImportProperty[]; errors: string[] } => {
  if (rows.length === 0) {
    return { items: [], errors: ['Excel 为空，未读取到任何数据。'] }
  }

  const headerRow = rows[0] || []
  const headers = headerRow.map((cell) => normalizeHeader(normalizeCell(cell)))

  const nameIndex = findHeaderIndex(headers, ['属性名称'])
  const typeIndex = findHeaderIndex(headers, ['属性类型'])
  const enumIndex = findHeaderIndex(headers, ['枚举选项'])

  const headerErrors: string[] = []
  if (nameIndex < 0) {
    headerErrors.push('首行缺少“属性名称”列。')
  }
  if (typeIndex < 0) {
    headerErrors.push('首行缺少“属性类型”列。')
  }
  if (enumIndex < 0) {
    headerErrors.push('首行缺少“枚举选项”列。')
  }

  if (headerErrors.length > 0) {
    return { items: [], errors: headerErrors }
  }

  const items: ImportProperty[] = []
  const errors: string[] = []

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i] || []
    const nameValue = normalizeCell(row[nameIndex])
    const typeValue = normalizeCell(row[typeIndex])
    const enumValue = normalizeCell(row[enumIndex])

    if (!nameValue && !typeValue && !enumValue) {
      continue
    }

    if (!nameValue) {
      errors.push(`第 ${i + 1} 行“属性名称”为空，已跳过。`)
      continue
    }

    const parsedEnum = parseEnumCell(enumValue)

    items.push({
      rowNumber: i + 1,
      propertyName: nameValue,
      propertyTypeRaw: typeValue,
      enumOptionsRaw: enumValue,
      enumOptions: parsedEnum.options,
    })
  }

  if (items.length === 0 && errors.length === 0) {
    errors.push('从第二行开始未识别到可导入内容。')
  }

  return { items, errors }
}

const parseExcelFile = async (file: File, csvEncoding: CsvEncoding): Promise<ParseResult> => {
  const fileName = file.name.toLowerCase()
  const buffer = await file.arrayBuffer()
  let workbook: XLSX.WorkBook
  let usedEncoding: 'utf-8' | 'gb18030' | '' = ''

  if (fileName.endsWith('.csv')) {
    const bytes = new Uint8Array(buffer)
    usedEncoding = resolveCsvEncoding(bytes, csvEncoding)
    const csvText = safeDecode(bytes, usedEncoding)
    workbook = XLSX.read(csvText, { type: 'string', raw: true })
  } else {
    workbook = XLSX.read(buffer, { type: 'array' })
  }

  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    return {
      items: [],
      errors: ['未找到工作表。'],
      usedEncoding,
    }
  }

  const firstSheet = workbook.Sheets[firstSheetName]
  const rows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
    header: 1,
    defval: '',
    raw: true,
  })

  const parsed = parseRowsToItems(rows)
  return {
    items: parsed.items,
    errors: parsed.errors,
    usedEncoding,
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const getTeamUUID = async (): Promise<string> => {
  const teamFromEnv = await env.getTeamID()
  if (teamFromEnv) {
    return String(teamFromEnv)
  }

  const fromStorage = localStorage.getItem('teamUUID') || ''
  if (fromStorage) {
    return fromStorage
  }

  throw new Error('未获取到 teamUUID，请确认当前在团队上下文中打开插件。')
}

const post = async (url: string, data: Record<string, any> | any[]): Promise<any> => {
  const response = await OPFetch(url, {
    method: 'post',
    data,
    headers: {
      'Content-Type': 'application/json',
    },
  })
  return response
}

const extractFieldUUID = (response: any): string | '' => {
  const candidates = [
    response?.field_uuid,
    response?.data?.field_uuid,
    response?.data?.data?.field_uuid,
    response?.data?.fieldUUID,
    response?.data?.data?.fieldUUID,
  ]

  for (let i = 0; i < candidates.length; i += 1) {
    if (candidates[i]) {
      return String(candidates[i])
    }
  }
  return ''
}

const extractErrorMessage = (response: any): string => {
  return (
    response?.message ||
    response?.msg ||
    response?.error ||
    response?.data?.message ||
    response?.data?.msg ||
    response?.data?.error ||
    '接口返回异常'
  )
}

const buildOptionPayload = (fieldUUID: string, options: string[]) => {
  return {
    field_uuid: fieldUUID,
    options: options.map((value, index) => {
      const colorItem = OPTION_COLORS[index % OPTION_COLORS.length]
      return {
        value,
        color: colorItem.color,
        background_color: colorItem.background_color,
        position: index,
      }
    }),
  }
}

const getPresetGroupSuffix = (baseSuffix: string, groupIndex: number, groupCount: number): string => {
  if (groupCount <= 1) {
    return baseSuffix
  }
  return `${baseSuffix}${groupIndex}`
}

const buildPresetFieldsForSuffix = (suffix: string): FieldCreatePayload[] => {
  return PRESET_TEMPLATES.map((template) => {
    return {
      field: {
        name: `${template.namePrefix}${suffix}`,
        type: template.type,
        description: template.descriptionTemplate(suffix),
        ...(template.setting ? { setting: JSON.parse(JSON.stringify(template.setting)) } : {}),
      },
    }
  })
}

const applyPostCreateConfig = async (
  teamUUID: string,
  fieldUUID: string,
  fieldType: string,
  enumOptions: string[],
  cascadePaths: string[][],
) => {
  if (['single_option', 'multi_option', 'tag'].includes(fieldType) && enumOptions.length > 0) {
    const optionUrl = `/project/api/ones-project/team/${teamUUID}/v2/field/option/add_or_update`
    await post(optionUrl, buildOptionPayload(fieldUUID, enumOptions))
    return
  }

  if (['cascade_single_option', 'cascade_multi_option'].includes(fieldType)) {
    const cascadeUrl = `/project/api/ones-project/team/${teamUUID}/v2/field/cascade/${fieldUUID}/add`
    if (cascadePaths.length > 0) {
      await post(cascadeUrl, buildCascadeTree(cascadePaths))
    }
  }
}

const App = () => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [csvEncoding, setCsvEncoding] = useState<CsvEncoding>('auto')
  const [usedEncoding, setUsedEncoding] = useState<'utf-8' | 'gb18030' | ''>('')
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [batchCreating, setBatchCreating] = useState(false)
  const [batchSuffix, setBatchSuffix] = useState('_test')
  const [batchGroupCount, setBatchGroupCount] = useState('1')
  const [error, setError] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const [parseWarnings, setParseWarnings] = useState<string[]>([])
  const [items, setItems] = useState<ImportProperty[]>([])
  const [createResults, setCreateResults] = useState<CreateResult[]>([])

  const jsonPreview = useMemo(() => {
    const payload = items.map((item) => ({
      name: item.propertyName,
      type: item.propertyTypeRaw,
      enumOptions: item.enumOptions,
    }))

    return JSON.stringify(payload, null, 2)
  }, [items])

  const onPickFile = () => {
    fileInputRef.current?.click()
  }

  const onFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }

    setLoading(true)
    setError('')
    setCopyStatus('')
    setCreateResults([])
    setParseWarnings([])
    setUsedEncoding('')
    setFileName(file.name)

    try {
      const result = await parseExcelFile(file, csvEncoding)
      setUsedEncoding(result.usedEncoding)
      setParseWarnings(result.errors)

      if (result.items.length === 0) {
        setItems([])
        setError('未识别到要导入的属性，请检查首行表头与第二行开始的数据。')
      } else {
        setItems(result.items)
      }
    } catch {
      setItems([])
      setError('文件解析失败，请确认文件是 .xlsx/.xls/.csv 且内容格式正确。')
    } finally {
      setLoading(false)
    }
  }

  const copyJson = async () => {
    if (!jsonPreview) {
      return
    }

    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      setCopyStatus('当前环境不支持剪贴板 API，请手动复制。')
      return
    }

    try {
      await navigator.clipboard.writeText(jsonPreview)
      setCopyStatus('JSON 已复制到剪贴板')
    } catch {
      setCopyStatus('复制失败，请手动复制。')
    }
  }

  const createFieldsInTeam = async () => {
    if (items.length === 0) {
      setError('没有可创建的属性。请先导入 Excel。')
      return
    }

    setCreating(true)
    setError('')
    setCreateResults([])

    try {
      const teamUUID = await getTeamUUID()
      const nextResults: CreateResult[] = []

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i]
        const apiType = normalizeTypeToApi(item.propertyTypeRaw, item.enumOptions)

        if (!apiType) {
          nextResults.push({
            rowNumber: item.rowNumber,
            source: 'excel',
            propertyName: item.propertyName,
            propertyType: item.propertyTypeRaw,
            status: 'skipped',
            message: '无法识别属性类型，请使用标准类型名称或 API 类型值。',
          })
          continue
        }

        const enumCellParsed = parseEnumCell(item.enumOptionsRaw)

        const payload: FieldCreatePayload = {
          field: {
            name: item.propertyName,
            type: apiType,
            description: `由 Excel 导入创建（第 ${item.rowNumber} 行）`,
          },
        }

        // 需要 setting 的高级类型，允许在“枚举选项”列写 JSON
        if (
          ['ref_single_option', 'ref_multi_option', 'stay_count', 'stay_time', 'step_range', 'appear_time', 'expression'].includes(
            apiType,
          )
        ) {
          if (!enumCellParsed.setting) {
              nextResults.push({
                rowNumber: item.rowNumber,
                source: 'excel',
                propertyName: item.propertyName,
                propertyType: apiType,
                status: 'skipped',
                message: '该类型需要 setting JSON，请在“枚举选项”列填写。',
              })
            continue
          }
          payload.field.setting = enumCellParsed.setting
        }

        try {
          const addUrl = `/project/api/ones-project/team/${teamUUID}/v2/field/add`
          const addResp = await post(addUrl, payload)
          const fieldUUID = extractFieldUUID(addResp)

          if (!fieldUUID) {
            nextResults.push({
              rowNumber: item.rowNumber,
              source: 'excel',
              propertyName: item.propertyName,
              propertyType: apiType,
              status: 'failed',
              message: extractErrorMessage(addResp),
            })
            await sleep(200)
            continue
          }

          // 选项类字段写入选项
          const paths = enumCellParsed.cascadePaths.length > 0
            ? enumCellParsed.cascadePaths
            : item.enumOptions.map((value) => [value])
          await applyPostCreateConfig(teamUUID, fieldUUID, apiType, item.enumOptions, paths)

          nextResults.push({
            rowNumber: item.rowNumber,
            source: 'excel',
            propertyName: item.propertyName,
            propertyType: apiType,
            status: 'success',
            message: '创建成功',
            fieldUUID,
          })
        } catch (createError: any) {
          nextResults.push({
            rowNumber: item.rowNumber,
            source: 'excel',
            propertyName: item.propertyName,
            propertyType: apiType,
            status: 'failed',
            message: createError?.message || '请求失败',
          })
        }

        await sleep(200)
      }

      setCreateResults(nextResults)
    } catch (outerError: any) {
      setError(outerError?.message || '创建属性失败')
    } finally {
      setCreating(false)
    }
  }

  const createPresetGroupsInTeam = async () => {
    const groupCount = Number.parseInt(batchGroupCount, 10)
    if (Number.isNaN(groupCount) || groupCount <= 0) {
      setError('组数必须是大于 0 的整数。')
      return
    }
    if (groupCount > 20) {
      setError('组数过大，请控制在 20 组以内。')
      return
    }

    setBatchCreating(true)
    setError('')
    setCreateResults([])

    try {
      const teamUUID = await getTeamUUID()
      const nextResults: CreateResult[] = []

      for (let g = 0; g < groupCount; g += 1) {
        const suffix = getPresetGroupSuffix(batchSuffix, g, groupCount)
        const fields = buildPresetFieldsForSuffix(suffix)

        for (let i = 0; i < fields.length; i += 1) {
          const payload = fields[i]
          const fieldType = payload.field.type
          const rowLabel = `G${g + 1}-${i + 1}`

          try {
            const addUrl = `/project/api/ones-project/team/${teamUUID}/v2/field/add`
            const addResp = await post(addUrl, payload)
            const fieldUUID = extractFieldUUID(addResp)

            if (!fieldUUID) {
              nextResults.push({
                rowNumber: rowLabel,
                source: 'preset',
                propertyName: payload.field.name,
                propertyType: fieldType,
                status: 'failed',
                message: extractErrorMessage(addResp),
              })
              await sleep(200)
              continue
            }

            let enumOptions: string[] = []
            let cascadePaths: string[][] = []

            if (fieldType === 'single_option') {
              enumOptions = PRESET_SINGLE_OPTIONS
            } else if (fieldType === 'multi_option') {
              enumOptions = PRESET_MULTI_OPTIONS
            } else if (fieldType === 'tag') {
              enumOptions = PRESET_TAG_OPTIONS
            } else if (fieldType === 'cascade_single_option') {
              cascadePaths = [
                ['四川', '成都', '高新区'],
                ['四川', '成都', '武侯区'],
                ['四川', '绵阳', '三台县'],
                ['四川', '绵阳', '梓潼县'],
                ['重庆', '高新区'],
                ['重庆', '经开区'],
              ]
            } else if (fieldType === 'cascade_multi_option') {
              cascadePaths = [
                ['市场部', '销售部', '一部'],
                ['市场部', '销售部', '二部'],
                ['市场部', '运营部'],
                ['研发部', '开发组'],
                ['研发部', '测试组'],
                ['研发部', '产品组'],
                ['研发部', '运维组'],
                ['行政部', '人事'],
                ['行政部', '行政'],
                ['财务部', '出纳'],
                ['财务部', '会计'],
              ]
            }

            await applyPostCreateConfig(teamUUID, fieldUUID, fieldType, enumOptions, cascadePaths)

            nextResults.push({
              rowNumber: rowLabel,
              source: 'preset',
              propertyName: payload.field.name,
              propertyType: fieldType,
              status: 'success',
              message: '创建成功',
              fieldUUID,
            })
          } catch (createError: any) {
            nextResults.push({
              rowNumber: rowLabel,
              source: 'preset',
              propertyName: payload.field.name,
              propertyType: fieldType,
              status: 'failed',
              message: createError?.message || '请求失败',
            })
          }

          await sleep(200)
        }
      }

      setCreateResults(nextResults)
    } catch (outerError: any) {
      setError(outerError?.message || '批量创建失败')
    } finally {
      setBatchCreating(false)
    }
  }

  return (
    <div className="create-property-page">
      <h1>创建属性</h1>
      <p className="page-desc">首行表头必须是：属性名称 / 属性类型 / 枚举选项；从第二行开始为导入内容。</p>

      <div className="template-hint">示例：属性名称 | 属性类型 | 枚举选项（支持逗号分隔；级联可用 A&gt;B&gt;C）</div>

      <div className="toolbar">
        <Button type="primary" loading={loading} onClick={onPickFile}>
          导入 Excel
        </Button>
        <Button type="primary" loading={creating} onClick={createFieldsInTeam}>
          在当前团队创建属性
        </Button>
        <label className="encoding-label">
          CSV 编码
          <select
            className="encoding-select"
            value={csvEncoding}
            onChange={(event) => setCsvEncoding(event.target.value as CsvEncoding)}
          >
            <option value="auto">自动</option>
            <option value="utf-8">UTF-8</option>
            <option value="gb18030">GB18030/GBK</option>
          </select>
        </label>
        <input
          ref={fileInputRef}
          className="file-input"
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={onFileChange}
        />
        {fileName ? <span className="file-name">当前文件：{fileName}</span> : null}
        {usedEncoding ? <span className="file-name">识别编码：{usedEncoding}</span> : null}
      </div>

      <div className="batch-panel">
        <div className="batch-title">批量一键导入预置属性组</div>
        <div className="batch-desc">
          基于你提供的脚本模板创建一整组属性。组数大于 1 时，后缀会自动追加组序号（如 <code>_test0</code>、<code>_test1</code>）。
        </div>
        <div className="batch-row">
          <label className="field-label">
            suffix
            <input
              className="text-input"
              value={batchSuffix}
              onChange={(event) => setBatchSuffix(event.target.value)}
              placeholder="_test"
            />
          </label>
          <label className="field-label">
            组数
            <input
              className="text-input"
              value={batchGroupCount}
              onChange={(event) => setBatchGroupCount(event.target.value)}
              placeholder="1"
            />
          </label>
          <Button type="primary" loading={batchCreating} onClick={createPresetGroupsInTeam}>
            一键导入预置属性
          </Button>
        </div>
      </div>

      {error ? <div className="error-box">{error}</div> : null}

      {parseWarnings.length > 0 ? (
        <div className="warning-box">
          {parseWarnings.map((warning) => (
            <div key={warning}>{warning}</div>
          ))}
        </div>
      ) : null}

      {items.length > 0 ? (
        <div className="result-panel">
          <h2>导入识别结果（共 {items.length} 条）</h2>
          <table className="result-table">
            <thead>
              <tr>
                <th>Excel 行号</th>
                <th>属性名称</th>
                <th>属性类型</th>
                <th>枚举选项</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={`${item.rowNumber}-${item.propertyName}`}>
                  <td>{item.rowNumber}</td>
                  <td>{item.propertyName}</td>
                  <td>{item.propertyTypeRaw || '-'}</td>
                  <td>{item.enumOptions.join(' / ') || item.enumOptionsRaw || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="json-header">
            <h3>导入预览 JSON</h3>
            <Button onClick={copyJson}>复制 JSON</Button>
          </div>
          <pre className="json-preview">{jsonPreview}</pre>
          {copyStatus ? <p className="copy-status">{copyStatus}</p> : null}
        </div>
      ) : null}

      {createResults.length > 0 ? (
        <div className="result-panel">
          <h2>创建结果</h2>
          <table className="result-table">
            <thead>
              <tr>
                <th>来源</th>
                <th>行号/组序号</th>
                <th>属性名称</th>
                <th>类型</th>
                <th>结果</th>
                <th>信息</th>
                <th>field_uuid</th>
              </tr>
            </thead>
            <tbody>
              {createResults.map((result) => (
                <tr key={`${result.rowNumber}-${result.propertyName}-${result.status}`}>
                  <td>{result.source}</td>
                  <td>{result.rowNumber}</td>
                  <td>{result.propertyName}</td>
                  <td>{result.propertyType}</td>
                  <td>{result.status}</td>
                  <td>{result.message}</td>
                  <td>{result.fieldUUID || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}

ReactDOM.render(
  <ConfigProvider>
    <OPProvider>
      <App />
    </OPProvider>
  </ConfigProvider>,
  document.getElementById('ones-mf-root'),
)

lifecycle.onDestroy(() => {
  ReactDOM.unmountComponentAtNode(document.getElementById('ones-mf-root') as HTMLElement)
})
