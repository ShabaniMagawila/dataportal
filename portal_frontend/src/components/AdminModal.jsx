import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Upload, Check } from 'lucide-react'
import axios from 'axios'

const API_BASE = '/api/v1'

export default function AdminModal({ isOpen, onClose, onUploadSuccess, token }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [uploadForm, setUploadForm] = useState({ name: '', description: '', file: null })
  const [success, setSuccess] = useState(false)

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!uploadForm.file) return
    setLoading(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('name', uploadForm.name)
      formData.append('description', uploadForm.description)
      formData.append('file', uploadForm.file)

      await axios.post(`${API_BASE}/datasets/upload`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setSuccess(true)
      setTimeout(() => {
        onUploadSuccess()
        onClose()
        setSuccess(false)
        setUploadForm({ name: '', description: '', file: null })
      }, 2000)
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="modal-overlay">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass"
        style={{ width: '100%', maxWidth: '450px', background: 'white', padding: '30px', borderRadius: '15px', position: 'relative' }}
      >
        <button onClick={onClose} style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', cursor: 'pointer', color: '#999' }}>
          <X size={20} />
        </button>

        {success ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <div style={{ background: '#d4edda', color: '#28a745', width: '60px', height: '60px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px auto' }}>
              <Check size={32} />
            </div>
            <h3 style={{ margin: 0 }}>Success!</h3>
            <p style={{ color: '#666' }}>Dataset uploaded to PostGIS successfully.</p>
          </div>
        ) : (
          <div className="space-y-6">
            <header style={{ marginBottom: '25px' }}>
              <h2 style={{ margin: 0, fontWeight: '800' }}>Upload Dataset</h2>
              <p style={{ color: '#777', fontSize: '13px', marginTop: '5px' }}>Ingest spatial data into the PostGIS engine.</p>
            </header>

            <form onSubmit={handleUpload}>
              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label className="form-label">Dataset Name</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Regional Boundaries"
                  className="form-input"
                  value={uploadForm.name}
                  onChange={e => setUploadForm({...uploadForm, name: e.target.value})}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label className="form-label">Description (Optional)</label>
                <textarea 
                  className="form-input"
                  style={{ height: '80px', resize: 'none' }}
                  value={uploadForm.description}
                  onChange={e => setUploadForm({...uploadForm, description: e.target.value})}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label className="form-label">Spatial File (GeoJSON, SHP, ZIP)</label>
                <div style={{ border: '2px dashed #ddd', borderRadius: '10px', padding: '20px', textAlign: 'center', position: 'relative' }}>
                  <Upload size={24} style={{ color: '#428bca', marginBottom: '10px' }} />
                  <div style={{ fontSize: '12px', color: '#666' }}>
                    {uploadForm.file ? uploadForm.file.name : 'Choose file or drag here'}
                  </div>
                  <input 
                    type="file" 
                    style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                    onChange={e => setUploadForm({...uploadForm, file: e.target.files[0]})}
                  />
                </div>
              </div>

              {error && <p style={{ color: '#e74c3c', fontSize: '12px', marginBottom: '15px' }}>{error}</p>}

              <button disabled={loading} className="btn-primary">
                {loading ? 'Processing Geometry...' : 'Upload to PostGIS'}
              </button>
            </form>
          </div>
        )}
      </motion.div>
    </div>
  )
}
