import React, { useState, useEffect } from 'react'
import { LayoutDashboard, Upload, Database, Settings, LogOut, Trash2, Globe, ChevronLeft, Shield, Eye, EyeOff, Users, Link as LinkIcon, Copy } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import AdminModal from '../components/AdminModal'

const API_BASE = '/api/v1'

const AdminPage = () => {
  const navigate = useNavigate()
  const [datasets, setDatasets] = useState([])
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [isLogin, setIsLogin] = useState(true)
  const [authForm, setAuthForm] = useState({ username: '', password: '', email: '', organization: '', sector: 'Government', role: 'admin' })
  const [userProfile, setUserProfile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchDatasets = async () => {
    if (!token) return
    try {
      const { data } = await axios.get(`${API_BASE}/datasets/`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setDatasets(data)
    } catch (err) {
      if (err.response?.status === 401) logout()
    }
  }

  useEffect(() => {
    fetchDatasets()
  }, [token])

  const handleAuth = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register'
      let res
      if (isLogin) {
        const params = new URLSearchParams()
        params.append('username', authForm.username)
        params.append('password', authForm.password)
        res = await axios.post(`${API_BASE}${endpoint}`, params, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        })
      } else {
        res = await axios.post(`${API_BASE}${endpoint}`, authForm)
      }
      const newToken = res.data.access_token
      setToken(newToken)
      localStorage.setItem('token', newToken)
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  const logout = () => {
    setToken(null)
    localStorage.removeItem('token')
  }

  const toggleVisibility = async (slug) => {
    try {
      await axios.patch(`${API_BASE}/datasets/${slug}/toggle-visibility`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      })
      fetchDatasets()
    } catch (err) {
      alert('Failed to toggle visibility')
    }
  }

  const deleteDataset = async (slug) => {
    if (!window.confirm('Are you sure you want to delete this dataset?')) return
    try {
      await axios.delete(`${API_BASE}/datasets/${slug}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      fetchDatasets()
    } catch (err) {
      alert('Failed to delete')
    }
  }

  // --- LOGIN SCREEN ---
  const [activeTab, setActiveTab] = useState('datasets')
  const [userList, setUserList] = useState([])
  const [currentUser, setCurrentUser] = useState(null)

  // Get User Profile on login
  useEffect(() => {
    if (token) {
       axios.get("http://localhost:8000/api/v1/users/me", {
         headers: { Authorization: `Bearer ${token}` }
       }).then(res => setCurrentUser(res.data))
    }
  }, [token])

  useEffect(() => {
    if (activeTab === 'users' && currentUser?.role === 'superadmin') {
       fetchUsers()
    }
  }, [activeTab, currentUser])

  const fetchUsers = async () => {
    try {
      const res = await axios.get("http://localhost:8000/api/v1/users/", {
        headers: { Authorization: `Bearer ${token}` }
      })
      setUserList(res.data)
    } catch (err) {
      console.error("Failed to fetch users")
    }
  }

  const handleRoleUpdate = async (userId, newRole) => {
    try {
      const formData = new FormData()
      formData.append('role', newRole)
      await axios.patch(`http://localhost:8000/api/v1/users/${userId}/role`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      })
      fetchUsers()
    } catch (err) {
      alert("Failed to update role")
    }
  }

  const handleStatusUpdate = async (slug, newStatus) => {
    let message = ''
    if (newStatus === 'rejected') {
      message = window.prompt("Please enter the reason for rejection (Instructions for the Admin):")
      if (message === null) return // user cancelled
    }

    try {
      const formData = new FormData()
      formData.append('status', newStatus)
      if (message) formData.append('message', message)

      await axios.patch(`http://localhost:8000/api/v1/datasets/${slug}/status`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      })
      fetchDatasets()
    } catch (err) {
      alert("Failed to update status")
    }
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
    alert("API Endpoint copied to clipboard!")
  }

  const showAPIInfo = (slug) => {
    const url = `http://localhost:8000/api/v1/datasets/${slug}/features`
    const message = `GEOJSON API ENDPOINT:\n\n${url}\n\n(You can use this link directly in QGIS or ArcGIS)`
    if (window.confirm(message + "\n\nClick OK to copy to clipboard.")) {
      copyToClipboard(url)
    }
  }

  if (!token) {
    return (
      <div className="modal-overlay" style={{ background: '#f0f2f5' }}>
        <div className="glass" style={{ width: '100%', maxWidth: '400px', padding: '40px', borderRadius: '15px', background: 'white' }}>
          <div style={{ textAlign: 'center', marginBottom: '30px' }}>
            <div style={{ background: '#428bca', width: '60px', height: '60px', borderRadius: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 15px auto', color: 'white shadow-lg' }}>
              <Shield size={32} style={{margin: 'auto'}} />
            </div>
            <h2 style={{ fontWeight: '900' }}>Admin Login</h2>
            <p style={{ color: '#777', fontSize: '13px' }}>Authentication Required</p>
          </div>

          <form onSubmit={handleAuth}>
            <div className="form-group">
              <label className="form-label">Username</label>
              <input 
                type="text" 
                className="form-input" 
                required 
                value={authForm.username} 
                onChange={e => setAuthForm({...authForm, username: e.target.value})}
              />
            </div>
            
            {!isLogin && (
              <>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input 
                    type="email" 
                    className="form-input" 
                    required 
                    value={authForm.email} 
                    onChange={e => setAuthForm({...authForm, email: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Organization / Ministry</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    required 
                    value={authForm.organization} 
                    placeholder="e.g. Ministry of Lands"
                    onChange={e => setAuthForm({...authForm, organization: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Sector</label>
                  <select 
                    className="form-input"
                    value={authForm.sector}
                    onChange={e => setAuthForm({...authForm, sector: e.target.value})}
                  >
                    <option value="Government">Government Sector</option>
                    <option value="Private">Private Sector</option>
                  </select>
                </div>
              </>
            )}

            <div className="form-group">
              <label className="form-label">Password</label>
              <input 
                type="password" 
                className="form-input" 
                required 
                value={authForm.password} 
                onChange={e => setAuthForm({...authForm, password: e.target.value})}
              />
            </div>

            {error && <p style={{ color: '#e74c3c', fontSize: '12px', margin: '10px 0' }}>{error}</p>}

            <button disabled={loading} className="btn-primary">
              {loading ? 'Authenticating...' : (isLogin ? 'Login' : 'Register')}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '20px' }}>
             <button 
               onClick={() => setIsLogin(!isLogin)}
               style={{ background: 'none', border: 'none', color: '#428bca', fontSize: '13px', cursor: 'pointer' }}
             >
               {isLogin ? "Need an account? Register" : "Already have an account? Login"}
             </button>
          </div>
          
          <div style={{ textAlign: 'center', marginTop: '10px' }}>
             <button 
               onClick={() => navigate('/portal')}
               style={{ background: 'none', border: 'none', color: '#999', fontSize: '12px', cursor: 'pointer' }}
             >
               Back to Public Map
             </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bootleaf-container" style={{ background: '#f0f2f5', display: 'flex', flexDirection: 'row' }}>
      {/* Sidebar Navigation */}
      <aside style={{ width: '240px', background: '#2c3e50', color: 'white', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Globe className="text-blue-400" />
          <span style={{ fontWeight: 'bold' }}>GIS Admin</span>
        </div>
        
        <div style={{ flex: 1, padding: '20px 0' }}>
          <div 
            onClick={() => setActiveTab('datasets')}
            style={{ 
              padding: '12px 25px', 
              background: activeTab === 'datasets' ? 'rgba(255,255,255,0.05)' : 'none', 
              borderLeft: activeTab === 'datasets' ? '4px solid #428bca' : '4px solid transparent', 
              display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' 
            }}
          >
            <Database size={18} /> Repositories
          </div>
          
          {currentUser?.role === 'superadmin' && (
            <div 
              onClick={() => setActiveTab('users')}
              style={{ 
                padding: '12px 25px', 
                background: activeTab === 'users' ? 'rgba(255,255,255,0.05)' : 'none', 
                borderLeft: activeTab === 'users' ? '4px solid #428bca' : '4px solid transparent', 
                display: 'flex', alignItems: 'center', gap: '10px', color: '#95a5a6', cursor: 'pointer' 
              }}
            >
              <Users size={18} /> User Management
            </div>
          )}

          <div style={{ padding: '12px 25px', display: 'flex', alignItems: 'center', gap: '10px', color: '#95a5a6', cursor: 'pointer' }}>
            <Settings size={18} /> System Settings
          </div>
          <div 
            onClick={logout}
            style={{ padding: '12px 25px', display: 'flex', alignItems: 'center', gap: '10px', color: '#e74c3c', cursor: 'pointer', marginTop: 'auto' }}
          >
            <LogOut size={18} /> Logout
          </div>
        </div>

        <div style={{ padding: '20px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <button 
            onClick={() => navigate('/portal')}
            style={{ background: 'none', border: '1px solid #95a5a6', color: '#95a5a6', width: '100%', padding: '8px', cursor: 'pointer', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
          >
            <ChevronLeft size={16} /> Public Map
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <header style={{ background: 'white', padding: '15px 30px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #ddd' }}>
          <div>
            <h2 style={{ margin: 0, fontWeight: '800' }}>Master Governance Console</h2>
            <div style={{ fontSize: '12px', color: '#95a5a6' }}>Logged in as: <span style={{ fontWeight: 'bold', color: '#2c3e50' }}>{currentUser?.username} ({currentUser?.role})</span></div>
          </div>
          <button 
            onClick={() => setIsUploadOpen(true)}
            style={{ background: '#428bca', color: 'white', border: 'none', padding: '8px 20px', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <Upload size={16} /> New Dataset
          </button>
        </header>

        <div style={{ padding: '30px', overflowY: 'auto' }}>
          {activeTab === 'datasets' ? (
            <div style={{ background: 'white', borderRadius: '8px', border: '1px solid #ddd', padding: '20px' }}>
               <h3 style={{ marginBottom: '20px', borderBottom: '2px solid #f0f2f5', paddingBottom: '10px' }}>Loaded Datasets</h3>
               
               <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', fontSize: '12px', color: '#7f8c8d' }}>
                      <th style={{ padding: '12px' }}>NAME</th>
                      <th style={{ padding: '12px' }}>SOURCE</th>
                      <th style={{ padding: '12px' }}>SECTOR</th>
                      <th style={{ padding: '12px' }}>STATUS</th>
                      <th style={{ padding: '12px' }}>DATE</th>
                      <th style={{ padding: '12px', textAlign: 'center' }}>VISIBILITY</th>
                      <th style={{ padding: '12px', textAlign: 'right' }}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datasets.map(ds => (
                      <tr key={ds.id} style={{ borderBottom: '1px solid #f0f2f5' }}>
                        <td style={{ padding: '12px', fontWeight: 'bold' }}>{ds.name}</td>
                        <td style={{ padding: '12px', fontSize: '13px', color: '#428bca' }}>{ds.source_org}</td>
                        <td style={{ padding: '12px', fontSize: '11px' }}>
                          <span style={{ 
                            padding: '2px 8px', 
                            borderRadius: '10px', 
                            background: ds.sector === 'Government' ? '#e1f5fe' : '#f3e5f5',
                            color: ds.sector === 'Government' ? '#01579b' : '#4a148c'
                          }}>
                            {ds.sector}
                          </span>
                        </td>
                        <td style={{ padding: '12px', fontSize: '11px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <span style={{ 
                              padding: '2px 8px', 
                              borderRadius: '10px', 
                              background: ds.status === 'approved' ? '#e8f5e9' : ds.status === 'rejected' ? '#ffebee' : '#fff3e0',
                              color: ds.status === 'approved' ? '#2e7d32' : ds.status === 'rejected' ? '#c62828' : '#ef6c00',
                              fontWeight: 'bold',
                              textTransform: 'uppercase',
                              width: 'fit-content'
                            }}>
                              {ds.status || 'pending'}
                            </span>
                            {ds.status === 'rejected' && ds.rejection_message && (
                              <div style={{ fontStyle: 'italic', color: '#c62828', maxWidth: '200px' }}>
                                Fix: "{ds.rejection_message}"
                              </div>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '12px', fontSize: '13px' }}>{new Date(ds.created_at).toLocaleDateString()}</td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <button 
                            onClick={() => toggleVisibility(ds.slug)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: ds.is_public ? '#27ae60' : '#e74c3c' }}
                            title={ds.is_public ? "Publicly Visible" : "Paused / Hidden"}
                          >
                             {ds.is_public ? <Eye size={18} /> : <EyeOff size={18} />}
                          </button>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: '5px', justifyContent: 'flex-end' }}>
                            {ds.status !== 'approved' && (
                               <button onClick={() => handleStatusUpdate(ds.slug, 'approved')} style={{ background: '#2ecc71', color: 'white', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>APPROVE</button>
                            )}
                            {ds.status !== 'rejected' && (
                               <button onClick={() => handleStatusUpdate(ds.slug, 'rejected')} style={{ background: '#e74c3c', color: 'white', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>REJECT</button>
                            )}
                            <button 
                              onClick={() => showAPIInfo(ds.slug)}
                              style={{ background: 'none', border: 'none', color: '#f39c12', cursor: 'pointer' }}
                              title="View API Endpoint"
                            >
                              <LinkIcon size={16} />
                            </button>
                            <button 
                              onClick={() => deleteDataset(ds.slug)}
                              style={{ background: 'none', border: 'none', color: '#e74c3c', cursor: 'pointer' }}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
               </table>
            </div>
          ) : (
            /* User Management View */
            <div style={{ background: 'white', borderRadius: '8px', border: '1px solid #ddd', padding: '20px' }}>
               <h3 style={{ marginBottom: '20px', borderBottom: '2px solid #f0f2f5', paddingBottom: '10px' }}>Platform User Management</h3>
               <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', fontSize: '12px', color: '#7f8c8d' }}>
                      <th style={{ padding: '12px' }}>USERNAME</th>
                      <th style={{ padding: '12px' }}>EMAIL</th>
                      <th style={{ padding: '12px' }}>ORGANIZATION</th>
                      <th style={{ padding: '12px' }}>SECTOR</th>
                      <th style={{ padding: '12px' }}>ROLE</th>
                      <th style={{ padding: '12px', textAlign: 'right' }}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {userList.map(user => (
                      <tr key={user.id} style={{ borderBottom: '1px solid #f0f2f5' }}>
                        <td style={{ padding: '12px', fontWeight: 'bold' }}>{user.username}</td>
                        <td style={{ padding: '12px' }}>{user.email}</td>
                        <td style={{ padding: '12px' }}>{user.organization}</td>
                        <td style={{ padding: '12px' }}>{user.sector}</td>
                        <td style={{ padding: '12px' }}>
                          <span style={{ 
                            padding: '2px 8px', borderRadius: '10px', fontSize: '10px',
                            background: user.role === 'superadmin' ? '#e1f5fe' : '#f0f2f5',
                            color: user.role === 'superadmin' ? '#01579b' : '#7f8c8d',
                            fontWeight: 'bold'
                          }}>
                            {user.role}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right' }}>
                          {user.role === 'admin' && (
                             <button 
                               onClick={() => handleRoleUpdate(user.id, 'superadmin')}
                               style={{ background: '#2ecc71', color: 'white', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}
                             >
                               PROMOTE TO SUPERADMIN
                             </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
               </table>
            </div>
          )}
        </div>
      </main>

      <AdminModal 
        isOpen={isUploadOpen} 
        onClose={() => setIsUploadOpen(false)} 
        onUploadSuccess={fetchDatasets} 
        token={token}
      />
    </div>
  )
}

export default AdminPage
