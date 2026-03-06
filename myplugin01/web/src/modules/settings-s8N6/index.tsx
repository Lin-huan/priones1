import React, { useState } from 'react'
import ReactDOM from 'react-dom'
import { Button, ConfigProvider, Modal } from '@ones-design/core'
import { lifecycle, OPProvider } from '@ones-op/bridge'
import { OPFetch } from '@ones-op/fetch'
import { env } from '@ones-op/sdk/web'
import LocalMarkdownViewer from './LocalMarkdownViewer'
import './index.css'

type DocType = 'structure' | 'development' | 'api' | ''

const docContents: Record<Exclude<DocType, ''>, string> = {
  structure: `# 项目结构介绍

本文档详细介绍项目的完整目录结构和文件说明。

## 📁 项目根目录结构

\`\`\`
lanjinPluginCC/
├── 📂 backend/                 # 后端代码目录
│   ├── 📂 src/
│   │   └── index.ts           # 主要后端逻辑，包含 hello API
│   ├── package.json           # 后端依赖配置
│   └── tsconfig.json          # TypeScript 编译配置
├── 📂 config/                  # 插件配置目录
│   ├── plugin.yaml            # 插件元数据配置（核心文件）
│   └── local.yaml             # 本地开发配置
├── 📂 web/                     # 前端代码目录
│   ├── 📂 src/
│   │   └── 📂 modules/
│   │       └── 📂 settings-B-DF/  # Settings 模块
│   │           ├── index.tsx          # 主组件
│   │           ├── LocalMarkdownViewer.tsx  # Markdown 查看器
│   │           ├── LocalMarkdownViewer.css  # 样式文件
│   │           └── index.css          # 模块样式
│   ├── 📂 dist/                # 构建输出目录
│   ├── 📂 public/              # 静态资源目录
│   ├── package.json            # 前端依赖配置
│   └── tsconfig.json           # 前端 TypeScript 配置
├── 📂 workspace/               # 工作区相关文件
├── package.json                # 项目主配置文件
├── op.config.mjs              # OP CLI 配置文件
└── lanjinPluginCC.opk         # 🎁 最终插件包
\`\`\`

## 🔧 核心文件详解

### config/plugin.yaml
插件的核心配置文件，定义了：
- 📋 **服务信息**: app_id, 名称, 版本等
- 🔌 **API接口**: hello 接口配置
- 📱 **模块配置**: Settings 模块定义
- 🛡️ **权限策略**: 安全相关设置

### backend/src/index.ts
后端主文件，包含：
- 🚀 **生命周期函数**: Install, Enable, Disable 等
- 📡 **API接口**: hello 函数实现
- 🔒 **环境获取**: orgId, teamID 等信息

### web/src/modules/settings-B-DF/
Settings 模块前端实现：
- 🎨 **React 组件**: 使用 ONES Design 组件库
- 📝 **Markdown 支持**: 文档渲染功能
- 🔗 **API 交互**: 前后端通信测试
- 💅 **样式优化**: CSS 样式定制`,

  development: `# 🚀 开发指引

## 💻 开发环境要求

### 必需工具
- **Node.js**: >= 16.13.0
- **ONES CLI**: \`npm install -g @ones/cli --registry=https://npm.partner.ones.cn/registry/\`
- **Git**: 版本控制工具

### 验证安装
\`\`\`bash
ones --version    # 检查 ONES CLI 版本
node --version    # 检查 Node.js 版本
npm --version     # 检查 npm 版本
\`\`\`

## 🔧 常用开发命令

### 项目管理
\`\`\`bash
# 创建新插件项目
ones create -d <plugin-name>

# 添加模块
npx op add module

# 查看帮助
ones help
npx op help
\`\`\`

### 构建与打包
\`\`\`bash
# 开发版本打包（用于开发测试）
npm run packup -- --bump no-modify

# 生产版本打包（用于发布）
npm run packup -- --release --bump no-modify

# 清理构建文件
npm run clean
\`\`\`

### 调试命令
\`\`\`bash
# 启动后端调试模式
npm run debug

# 前端代码检查
cd web && npm run lint

# 构建前端（不打包）
cd web && npm run build
\`\`\`

## 🔄 开发工作流

### 1. 初始设置
1. 克隆或创建项目
2. 安装依赖：\`npm install\`
3. 安装前端依赖：\`cd web && npm install\`

### 2. 开发流程
1. **修改代码** - 编辑 \`web/src/\` 或 \`backend/src/\` 中的文件
2. **本地测试** - 运行 \`npm run debug\` 启动调试模式
3. **打包测试** - 运行 \`npm run packup -- --bump no-modify\`
4. **安装测试** - 将 \`.opk\` 文件安装到 ONES 系统测试

### 3. 调试指南
1. **安装开发包**（非 release 版本）到 ONES 系统
2. **打开插件设置** - 在系统设置中找到插件配置页面
3. **验证功能** - 点击"测试 Hello 接口"按钮验证后端连接
4. **查看文档** - 浏览各个文档标签页确认内容显示正常

## 🐛 常见问题与解决

### 构建问题
- **权限错误**: 使用 \`sudo\` 或检查文件权限
- **依赖问题**: 删除 \`node_modules\` 重新安装
- **版本冲突**: 检查 package.json 中的版本号一致性

### 运行时问题
- **API 调用失败**: 检查后端服务是否正常启动
- **模块加载错误**: 确认 plugin.yaml 中的模块配置正确
- **样式问题**: 检查 CSS 文件路径和引用`,

  api: `# 🔌 API 开发指南

本指南详细介绍如何在插件中开发和使用 API 接口。

## 📋 API 配置 (plugin.yaml)

### 基础配置结构
\`\`\`yaml
apis:
  - type: addition        # API 类型
    methods: [POST]       # 支持的 HTTP 方法
    url: /hello          # API 路径
    function: hello      # 对应的后端函数名
\`\`\`

### 完整配置示例
\`\`\`yaml
service:
  app_id: lanjin_plugin_cc_001
  name: lanjinPluginCC
  version: 1.0.0

apis:
  - type: addition
    methods:
      - POST
      - GET        # 也可以支持 GET 请求
    url: /hello
    function: hello
    description: "Hello World API for testing"
\`\`\`

## 🔧 后端 API 实现

### 函数签名
\`\`\`typescript
import type { PluginRequest, PluginResponse } from '@ones-op/node-types'

export async function hello(request: PluginRequest): Promise<PluginResponse> {
  // API 逻辑实现
}
\`\`\`

### 完整实现示例
\`\`\`typescript
import { Logger } from '@ones-op/node-logger'
import { env } from '@ones-op/sdk/backend'
import type { PluginRequest, PluginResponse } from '@ones-op/node-types'

export async function hello(request: PluginRequest): Promise<PluginResponse> {
  // 获取请求参数
  const body = request.body || {}
  const query = request.query || {}
  const headers = request.headers || {}

  // 记录日志
  Logger.info('[Plugin] hello API called', { body, query })

  // 获取环境信息
  const orgId = await env.getOrgId()
  const teamId = await env.getTeamID()

  // 处理业务逻辑
  const responseData = {
    message: 'Hello from LanjinPluginCC!',
    timestamp: new Date().toISOString(),
    orgId,
    teamId,
    requestBody: body,
    requestQuery: query,
    userAgent: headers['user-agent']
  }

  // 返回响应
  return {
    statusCode: 200,      // HTTP 状态码
    headers: {            // 响应头
      'Content-Type': 'application/json',
      'X-Plugin': 'lanjinPluginCC'
    },
    body: responseData    // 响应体
  }
}
\`\`\`

## 🌐 前端 API 调用

### 基础调用方式
\`\`\`typescript
import { OPFetch } from '@ones-op/fetch'
import { env } from '@ones-op/sdk/web'

// 简单 POST 请求
const response = await OPFetch('/project/api/project/hello', {
  method: 'post',
  data: { message: 'Hello from frontend!' }
})
\`\`\`

### 完整调用示例
\`\`\`typescript
const callHelloAPI = async () => {
  try {
    // 获取当前环境信息
    const orgId = await env.getOrgId()
    const teamId = await env.getTeamID()

    // 准备请求数据
    const requestData = {
      test: 'lanjin plugin cc test',
      timestamp: Date.now(),
      orgId,
      teamId,
    }

    // 发送请求
    const response = await OPFetch('/project/api/project/hello', {
      method: 'post',
      headers: {
        'Content-Type': 'application/json',
        'X-Client': 'LanjinPluginCC-Frontend'
      },
      data: requestData
    })

    // 处理响应
    console.log('API Response:', response)
    return response

  } catch (error) {
    console.error('API调用失败:', error)
    throw error
  }
}
\`\`\`

## 🔍 调试与测试

### 后端日志
\`\`\`typescript
import { Logger } from '@ones-op/node-logger'

// 不同级别的日志
Logger.info('信息日志', { data: 'some info' })
Logger.warn('警告日志', { warning: 'something' })
Logger.error('错误日志', { error: 'error details' })
Logger.debug('调试日志', { debug: 'debug info' })
\`\`\`

### 前端调试
\`\`\`typescript
// 在浏览器开发者工具中查看
console.log('API Request:', requestData)
console.log('API Response:', response)

// 使用 ONES Design 的 message 组件显示结果
import { message } from '@ones-design/core'
message.success('API调用成功！')
message.error('API调用失败：' + error.message)
\`\`\`

这个 Hello API 是插件的核心功能，用于验证前后端通信是否正常。您可以基于这个示例扩展更多的业务功能！`,
}

const App = () => {
  const [showDocs, setShowDocs] = useState(false)
  const [currentDoc, setCurrentDoc] = useState<DocType>('')
  const [docContent, setDocContent] = useState<string>('')
  const [modalVisible, setModalVisible] = useState(false)
  const [modalContent, setModalContent] = useState<any>(null)
  const [isSuccess, setIsSuccess] = useState(true)
  const [loading, setLoading] = useState(false)

  const getDocContent = (which: Exclude<DocType, ''>) => {
    setDocContent(docContents[which])
  }

  const openDoc = (which: Exclude<DocType, ''>) => {
    setCurrentDoc(which)
    setShowDocs(true)
    getDocContent(which)
  }

  const getDocTitle = (which: DocType) => {
    const map: Record<Exclude<DocType, ''>, string> = {
      structure: '项目结构介绍',
      development: '开发指引',
      api: 'API 开发指南',
    }
    return which ? map[which] : '文档'
  }

  const handleClick = async () => {
    setLoading(true)
    try {
      const response = await OPFetch('/project/api/project/hello', {
        method: 'post',
        data: {
          test: 'lanjin plugin cc test',
          timestamp: Date.now(),
          orgId: await env.getOrgId(),
          teamID: await env.getTeamID(),
        },
      })

      if (response && (response as any).data && (response as any).data.data) {
        const businessData = (response as any).data.data
        setIsSuccess(true)
        setModalContent({
          businessData,
          fullResponse: {
            status: (response as any).status,
            statusText: (response as any).statusText,
            headers: (response as any).headers,
            data: (response as any).data,
          },
        })
      } else {
        setIsSuccess(false)
        setModalContent({
          message: '接口调用失败',
          error: '返回结构不符合预期',
          details: response,
        })
      }
      setModalVisible(true)
    } catch (error) {
      setIsSuccess(false)
      setModalContent({
        message: '接口调用失败',
        error: (error as any).message || '网络错误',
        details: error,
      })
      setModalVisible(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="settings-page">
      <h1>myplugin01 Settings</h1>
      <p className="desc">本页面用于测试 Hello API，并展示本地内嵌文档。</p>

      <div className="actions">
        <Button type="primary" loading={loading} onClick={handleClick}>
          测试 Hello 接口
        </Button>
      </div>

      <div className="doc-actions">
        <Button onClick={() => openDoc('structure')}>📁 项目结构介绍</Button>
        <Button onClick={() => openDoc('development')}>🚀 开发指引</Button>
        <Button onClick={() => openDoc('api')}>🔌 API 开发指南</Button>
      </div>

      <Modal
        visible={modalVisible}
        title={isSuccess ? '接口调用成功' : '接口调用失败'}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="ok" type="primary" onClick={() => setModalVisible(false)}>
            知道了
          </Button>,
        ]}
      >
        <pre className="json-result">{JSON.stringify(modalContent, null, 2)}</pre>
      </Modal>

      <Modal
        visible={showDocs}
        title={getDocTitle(currentDoc)}
        width={900}
        onCancel={() => setShowDocs(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setShowDocs(false)}>
            关闭
          </Button>,
        ]}
      >
        <LocalMarkdownViewer content={docContent} />
      </Modal>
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
