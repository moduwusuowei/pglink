import axios from 'axios'
import { ElLoading, ElMessage } from 'element-plus'

// 创建axios实例
const request = axios.create({
  baseURL: '', // 使用vite代理，无需设置baseURL
  timeout: 60000, // 请求超时时间60秒
  headers: {
    'Content-Type': 'application/json'
  }
})

// 请求计数器，用于管理loading状态
let requestCount = 0
let loadingInstance = null

/**
 * 显示loading
 */
const showLoading = () => {
  if (requestCount === 0) {
    loadingInstance = ElLoading.service({
      lock: true,
      text: '加载中...',
      background: 'rgba(0, 0, 0, 0.7)'
    })
  }
  requestCount++
}

/**
 * 隐藏loading
 */
const hideLoading = () => {
  requestCount--
  if (requestCount <= 0) {
    requestCount = 0
    if (loadingInstance) {
      loadingInstance.close()
      loadingInstance = null
    }
  }
}

// 请求拦截器
request.interceptors.request.use(
  (config) => {
    // 显示loading（排除某些不需要loading的请求）
    if (!config.noLoading) {
      showLoading()
    }

    // 如果启用了认证，添加Token
    const token = localStorage.getItem('pglink_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => {
    hideLoading()
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  (response) => {
    hideLoading()

    const { data } = response

    // 处理blob响应（文件下载）
    if (response.config.responseType === 'blob') {
      return response
    }

    // 统一错误处理
    if (data.code !== 0 && data.code !== 200) {
      const errorMsg = data.msg || data.message || '请求失败'
      // 保留原始 data（包含 detail、message、category）供业务 catch 访问
      const err = new Error(errorMsg)
      err.response = response
      err.data = data
      // 标记为业务错误，由业务组件自定义提示
      err.isBusinessError = true
      return Promise.reject(err)
    }

    return data
  },
  (error) => {
    hideLoading()

    // 处理网络错误或服务器错误
    let message = '网络错误，请稍后重试'

    if (error.response) {
      const { status, data } = error.response
      switch (status) {
        case 400:
          message = data?.msg || '请求参数错误'
          break
        case 401:
          message = '未授权，请重新登录'
          // 可以在这里处理登出逻辑
          break
        case 403:
          message = '拒绝访问'
          break
        case 404:
          message = '请求的资源不存在'
          break
        case 500:
          message = data?.msg || '服务器内部错误'
          break
        default:
          message = data?.msg || `请求失败(${status})`
      }
    } else if (error.request) {
      message = '服务器无响应，请检查网络连接'
    } else {
      message = error.message
    }

    ElMessage.error(message)
    return Promise.reject(error)
  }
)

export default request
