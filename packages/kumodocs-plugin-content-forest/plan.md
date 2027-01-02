实施顺序

1. 第一阶段：确定现有消费契约

   核对 Navbar、Sidebar、Dropdown 的完整数据结构和调用链，特别是当前 Sidebar Siblings、当前节点定位、默认展开和手动 Sidebar 配置。形成 Forest 输入与现有 Docs 输出的对应关系。

2. 第二阶段：实现最小 Navigation 能力

   直接消费 Core 数据，先实现通用导航数据投影。不要引入独立内容模型、索引和 URL 系统。

3. 第三阶段：Docs 适配

   在 Docs 插件中增加 Forest Navigation 的消费适配，将结果转换成现有主题消费的数据结构。保留 Docs 特有配置能力。

4. 第四阶段：逐步接入 Theme

   Navbar、Sidebar、Dropdown 分别接入。Theme 负责渲染和交互，Forest 不依赖 Theme。

5. 第五阶段：最终验证

   对照现有功能验证多 Root、手动 Sidebar、自动 Sidebar、当前节点、展开状态、移动端和下拉导航。确认没有功能回退后再考虑清理重复实现。

# **Forest Navigation 最终实施方案**

**仓库：** `kumo-docs/kumodocs`\
**分支：** `feat/forest_feature_dev`\
**实施范围：** Forest Navigation、Docs Navigation Adapter、Classic Theme、网站导航配置。

本方案直接定义最终实现，不包含过渡架构。

## **1. 最终架构**

```plaintext
meta.json
   │
   ▼
Forest Core
   │
   ├── Entity Tree
   ├── Entity / Raw Resource
   ├── URL / Index
   └── Core Query API
   │
   ▼
Forest Navigation
   │
   ├── Navigation Model
   ├── Navbar Projection
   ├── Sidebar Projection
   ├── Dropdown Projection
   ├── Navigation Context
   ├── Visibility
   └── Ordering
   │
   ▼
Docs Navigation Adapter
   │
   ├── Document Metadata
   ├── Draft / Unlisted
   └── Theme Data Adapter
   │
   ▼
Classic Theme
   │
   ├── Navbar
   ├── Desktop Sidebar
   ├── Mobile Sidebar
   ├── Dropdown
   └── Mobile Navigation
```

Theme Config 独立于导航数据链，只负责 UI 表现。`website/sidebars.ts` 可以存在，但不再定义任何导航节点、目录结构、链接、标签或顺序。

## **2. Forest Navigation 最终目录**

```plaintext
packages/kumodocs-plugin-content-forest/src/navigation/
├── index.ts
├── types.ts
├── navigation.ts
├── projection.ts
├── navbar.ts
├── sidebar.ts
├── dropdown.ts
├── context.ts
├── visibility.ts
└── ordering.ts
```

### **文件职责**

| 文件            | 最终职责                                    |
| --------------- | ------------------------------------------- |
| `index.ts`      | Navigation 公共导出                         |
| `types.ts`      | 统一导航模型、投影结果、上下文类型          |
| `navigation.ts` | Navigation 实例及统一查询入口               |
| `projection.ts` | Core Entity Tree 到 Navigation Model 的转换 |
| `navbar.ts`     | Navbar 导航投影                             |
| `sidebar.ts`    | Sidebar 导航投影                            |
| `dropdown.ts`   | Dropdown 导航投影                           |
| `context.ts`    | 当前节点、父级、祖先、兄弟、子级            |
| `visibility.ts` | 导航节点可见性处理                          |
| `ordering.ts`   | 节点排序与位置处理                          |

Forest Core 现有文件和 API 保持原样，不把 Core 查询函数搬入 Navigation。

## **3. 统一 Navigation Model**

Navigation Model 是所有导航消费者的共同数据结构。

```typescript
export type NavigationNodeType = 'root' | 'directory' | 'document' | 'raw';

export interface NavigationNode {
  id: string;
  type: NavigationNodeType;

  label: string;
  href?: string;

  parentId?: string;
  children: NavigationNode[];

  hidden: boolean;
  order?: number;
  position?: string;

  defaultOpen?: boolean;
  collapsible?: boolean;
}

export interface NavigationTree {
  roots: NavigationNode[];
  nodes: Map<string, NavigationNode>;
}
```

字段来源：

| 字段          | 来源                     |
| ------------- | ------------------------ |
| `id`          | Core Entity 标识         |
| `type`        | Core Entity 类型         |
| `label`       | Meta / Entity 已解析标签 |
| `href`        | Core URL                 |
| `parentId`    | Core Entity 父子关系     |
| `children`    | Core Entity Tree         |
| `hidden`      | Meta                     |
| `order`       | Meta                     |
| `position`    | Meta                     |
| `defaultOpen` | Meta                     |
| `collapsible` | Meta                     |

这里的 `NavigationNode` 是导航消费投影，不是第二套内容 Entity。

`NavigationTree.nodes` 用于稳定节点定位，避免不同消费者各自遍历和构建节点索引。

### **Projection 的规则**

1. 遍历 Core 已有 Entity Tree。
2. 将参与导航的 Entity 转换为 Navigation Node。
3. 使用 Core 已解析 URL，不重新计算 URL。
4. 保留节点父子关系。
5. 保留 Meta 导航属性。
6. 按统一规则处理可见性。
7. 建立节点索引。
8. 生成统一 NavigationTree。

Raw Resource 具有独立类型，其是否进入导航由 Meta 的 Raw 可见性语义决定，不能与普通 Document 混同。

## **4. Navigation 公共 API**

统一由 `createNavigation()` 创建 Navigation 实例。

```typescript
export interface Navigation {
  tree: NavigationTree;

  getNavbar(): NavbarProjection;

  getSidebar(options: SidebarOptions): SidebarProjection;

  getDropdown(options: DropdownOptions): DropdownProjection;

  getContext(options: NavigationContextOptions): NavigationContext;
}
```

创建入口：

```typescript
export function createNavigation(forest: Forest): Navigation;
```

具体的 `Forest` 类型直接引用 Core 的现有公共类型。

### **4.1 Navbar API**

```typescript
export interface NavbarProjection {
  items: NavbarNode[];
}

export interface NavbarNode {
  id: string;
  label: string;
  href: string;
  activeBasePath?: string;
  children: NavbarNode[];
}
```

实现职责：

- 以 Root 为 Navbar 顶级节点。
- 根据 Meta 的导航属性筛选 Root。
- 按统一顺序规则排列。
- 生成 Root Landing URL。
- 保留子节点供 Dropdown 使用。
- 提供当前 Root 的激活匹配信息。

Theme 用户自定义 Navbar Item 不属于 Forest Navigation，由 Theme 独立合并。

### **4.2 Sidebar API**

```typescript
export interface SidebarOptions {
  rootId: string;
}

export interface SidebarProjection {
  rootId: string;
  items: SidebarNode[];
}

export interface SidebarNode {
  id: string;
  type: NavigationNodeType;
  label: string;
  href?: string;

  children: SidebarNode[];

  defaultOpen?: boolean;
  collapsible?: boolean;
}
```

实现职责：

- 获取指定 Root 的导航树。
- 使用统一 Visibility 规则。
- 生成 Sidebar 专用投影。
- 保留 Directory 和 Document 层级。
- 输出默认展开属性。
- 不生成 Docs Category 或 HTML Sidebar Item。

Sidebar 不再依赖 `sidebars.ts`，也不存在手动 Sidebar 树。

### **4.3 Dropdown API**

```typescript
export interface DropdownOptions {
  nodeId: string;
}

export interface DropdownProjection {
  node: NavbarNode;
  items: NavbarNode[];
}
```

Dropdown 直接使用 Navigation Tree 的子节点。

不建立独立的 Dropdown Tree，不重新定义导航层级。

### **4.4 Navigation Context API**

```typescript
export interface NavigationContext {
  current?: NavigationNode;
  root?: NavigationNode;

  parent?: NavigationNode;
  ancestors: NavigationNode[];

  siblings: NavigationNode[];
  children: NavigationNode[];
}

export interface NavigationContextOptions {
  url: string;
}
```

实现逻辑：

```plaintext
URL
 │
 ▼
Core URL 查询
 │
 ▼
Current Entity
 │
 ▼
Navigation Node
 │
 ├── Root
 ├── Parent
 ├── Ancestors
 ├── Siblings
 └── Children
```

Siblings 统一定义为当前节点直接父级的 children。

没有父级时返回当前 Root 的顶级节点。

这直接替代旧的 `useCurrentSidebarSiblings()` 内容定位逻辑。

## **5. 统一排序、可见性和展开规则**

### **5.1 Ordering**

所有导航投影使用同一套 Ordering 实现。

- `order` 决定节点顺序。
- `position` 决定 Meta 定义的位置或分组语义。
- 不把两个字段合并。
- 同级节点使用确定性的稳定排序。
- Navbar、Sidebar、Dropdown 不再各自排序。

### **5.2 Visibility**

分为通用规则和 Docs 规则。

**Forest 通用规则：**

- Meta `hidden`。
- Entity 类型。
- Raw Resource 的导航声明。
- 导航父子关系。

**Docs Adapter 规则：**

- Draft。
- Unlisted。
- 文档专属展示限制。

Navigation 不直接引用 Docs 的 Draft、Unlisted 类型。

### **5.3 Expansion**

Meta：

```json
{
  "defaultOpen": true,
  "collapsible": true
}
```

Forest Navigation 输出：

```typescript
{
  defaultOpen: true,
  collapsible: true,
}
```

Theme：

- 根据 `defaultOpen` 初始化展开状态。
- 根据 `collapsible` 决定是否允许折叠。
- 用户点击后更新运行时状态。
- 不修改 Meta。
- 不接受 website 配置覆盖节点默认状态。

## **6. Docs Navigation Adapter**

新增：

```plaintext
packages/kumodocs-plugin-content-docs/src/navigation/
├── index.ts
├── adapter.ts
├── visibility.ts
└── types.ts
```

### **adapter.ts**

负责：

1. 接收 Forest Navigation 实例。
2. 读取文档 Front Matter。
3. 处理 Draft / Unlisted。
4. 生成 Docs Theme 所需数据。
5. 将 Navigation Context 提供给客户端消费。
6. 适配 Docs 专属文档信息。

Docs Adapter 不允许：

- 创建 Sidebar Tree。
- 创建 Category Tree。
- 重新生成 Root Navbar。
- 维护独立导航排序。
- 重新计算 Entity URL。
- 接受手动 Sidebar 配置。

### **最终 Docs 输出结构**

```typescript
export interface DocsNavigationData {
  navbar: NavbarProjection;
  sidebars: Record<string, SidebarProjection>;
}
```

当前页面的 Navigation Context 由 Docs 客户端路由上下文按需提供，不需要把每个页面的完整上下文重复存入 Global Data。

## **7. Docs 旧代码改造**

| 文件 | 最终处理 |
| --- | --- |
| `src/registry/navbar.ts` | 删除重复 Navbar 构建，改为消费 Navigation |
| `src/globalData.ts` | 输出统一 DocsNavigationData |
| `src/index.ts` | 初始化 Forest Navigation 并注入 Docs Adapter |
| `src/sidebars/index.ts` | 删除旧 Sidebar Config 入口 |
| `src/sidebars/types.ts` | 删除旧配置类型，保留必要的 UI 消费类型 |
| `src/sidebars/processor.ts` | 删除旧树生成与 Category 构建机制 |
| `src/sidebars/postProcessor.ts` | 删除旧 Sidebar 后处理，Docs 特有过滤迁入 Adapter |
| `src/props.ts` | 使用新 Navigation 数据类型 |
| `src/client/docsUtils.tsx` | 改用 Navigation Context |

最终 Docs 不再有独立的 Sidebar 配置解析、目录树生成、Category 生成和当前节点 Breadcrumb 推导链。

## **8. Classic Theme 改造**

### **8.1 Navbar**

```plaintext
packages/kumodocs-theme-classic/src/theme/Navbar/
```

改为消费：

```typescript
NavbarProjection;
```

职责：

- 渲染 Meta Root。
- 渲染 Root 子级 Dropdown。
- 合并 Theme 自定义 Navbar Item。
- 根据 Navigation Context 激活当前 Root。

### **8.2 Desktop Sidebar**

```plaintext
packages/kumodocs-theme-classic/src/theme/DocSidebar/Desktop/
```

改为消费：

```typescript
SidebarProjection;
NavigationContext;
```

职责：

- 渲染统一 Sidebar Tree。
- 展示当前节点。
- 展示当前节点 Siblings。
- 根据默认展开状态初始化目录。
- 保留原有点击展开和折叠交互。

### **8.3 Mobile Sidebar**

```plaintext
packages/kumodocs-theme-classic/src/theme/DocSidebar/Mobile/
```

与 Desktop 共用同一 Sidebar Projection 和 Navigation Context。

移动端只保留独立的 UI 布局及交互。

### **8.4 Dropdown / Sliding**

```plaintext
packages/kumodocs-theme-classic/src/theme/NavbarItem/DropdownNavbarItem/
```

保留现有：

- Desktop Dropdown。
- Mobile Dropdown。
- Active Item 判断。
- 自动展开。
- 点击关闭。
- 键盘操作。
- Collapsible。
- Sliding 动画。

所有子节点数据改为 Navigation 提供。

## **9. website/sidebars.ts 最终处理**

保留文件的可能性，但清除所有导航内容定义。

| 配置                  | 最终状态 |
| --------------------- | -------- |
| Sidebar 数组          | 删除     |
| Autogenerated Sidebar | 删除     |
| Category 定义         | 删除     |
| Sidebar Item          | 删除     |
| Sidebar 排序          | 删除     |
| Sidebar 标签          | 删除     |
| Sidebar href          | 删除     |
| Sidebar defaultOpen   | 删除     |
| Navbar Root 数据      | 删除     |
| Navbar 自定义 UI Item | 保留     |
| Theme 布局            | 保留     |
| 样式                  | 保留     |
| UI 组件表现           | 保留     |

配置不能覆盖 Meta 定义的节点属性。

## **10. 文件变更清单**

新增

```plaintext
packages/kumodocs-plugin-content-forest/src/navigation/
packages/kumodocs-plugin-content-docs/src/navigation/
```

主要修改

```plaintext
packages/kumodocs-plugin-content-docs/src/index.ts
packages/kumodocs-plugin-content-docs/src/globalData.ts
packages/kumodocs-plugin-content-docs/src/registry/navbar.ts
packages/kumodocs-plugin-content-docs/src/props.ts
packages/kumodocs-plugin-content-docs/src/client/docsUtils.tsx

packages/kumodocs-theme-classic/src/theme/Navbar/
packages/kumodocs-theme-classic/src/theme/DocSidebar/
packages/kumodocs-theme-classic/src/theme/NavbarItem/DropdownNavbarItem/

website/sidebars.ts
```

删除旧机制

```plaintext
packages/kumodocs-plugin-content-docs/src/sidebars/
```

删除其中旧 Sidebar Config、Autogenerated Tree、Category Tree 和重复后处理实现；Docs 专属过滤和文档元数据适配归入新的 `navigation/`，不删除仍被其他功能使用的通用工具。

## **11. 最终交付结构与验收**

| 能力                  | 最终结果           |
| --------------------- | ------------------ |
| Meta 单一数据源       | 完成               |
| Navigation Model      | 完成               |
| Navbar Projection     | 完成               |
| Sidebar Projection    | 完成               |
| Dropdown Projection   | 完成               |
| Navigation Context    | 完成               |
| Siblings / Ancestors  | 完成               |
| Ordering / Visibility | 完成               |
| 默认展开              | 完成               |
| Draft / Unlisted      | Docs Adapter 处理  |
| Raw Resource          | 遵循 Raw Meta 语义 |
| Desktop / Mobile      | 共用导航数据       |
| Theme Config          | 只负责表现         |
| `website/sidebars.ts` | 无冲突导航配置     |
| 旧 Sidebar 机制       | 删除               |
| Core API              | 保持不变           |

**最终形成三个明确的产品层次：**

- Forest Core：管理内容。
- Forest Navigation：管理内容如何组织成导航消费数据。
- Docs / Theme：负责文档产品适配和 UI 表现。

Navbar、Sidebar、Dropdown 不再是三套导航系统，而是同一个 Forest Navigation Tree 的三种消费方式。
