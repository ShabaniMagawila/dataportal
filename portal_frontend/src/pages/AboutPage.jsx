import React from 'react'
import { Globe, Shield, Zap, Layers, Map as MapIcon, ChevronLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const AboutPage = () => {
  const navigate = useNavigate()

  return (
    <div className="bootleaf-container" style={{ background: '#f8f9fa', overflowY: 'auto' }}>
      {/* Reusing the navbar style for consistency */}
      <nav className="bootleaf-navbar">
        <div className="navbar-brand">BootLeaf</div>
        <div className="navbar-links">
           <div className="nav-link" onClick={() => navigate('/portal')}>Map Viewer</div>
        </div>
      </nav>

      <div style={{ maxWidth: '900px', margin: '60px auto', padding: '0 20px' }}>
        <header style={{ textAlign: 'center', marginBottom: '60px' }}>
          <div style={{ background: '#428bca', width: '80px', height: '80px', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px auto', color: 'white' }}>
            <Globe size={40} style={{margin: 'auto'}} />
          </div>
          <h1 style={{ fontSize: '36px', fontWeight: '900', color: '#222', marginBottom: '10px' }}>Advanced Geodata Portal</h1>
          <p style={{ color: '#666', fontSize: '18px' }}>Empowering spatial analysis through modern web technology.</p>
        </header>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '30px', marginBottom: '60px' }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '12px', border: '1px solid #ddd' }}>
            <div style={{ color: '#428bca', marginBottom: '15px' }}><Layers size={32} /></div>
            <h3 style={{ marginBottom: '10px', fontWeight: '700' }}>Spatial Catalog</h3>
            <p style={{ fontSize: '14px', color: '#555', lineHeight: '1.6' }}>Browse and visualize complex geographic datasets instantly. Support for Large GeoJSON and Shapefile transformations.</p>
          </div>

          <div style={{ background: 'white', padding: '30px', borderRadius: '12px', border: '1px solid #ddd' }}>
            <div style={{ color: '#8e44ad', marginBottom: '15px' }}><Zap size={32} /></div>
            <h3 style={{ marginBottom: '10px', fontWeight: '700' }}>Real-time Processing</h3>
            <p style={{ fontSize: '14px', color: '#555', lineHeight: '1.6' }}>Automatic coordinate reprojection and geometry optimization directly within the PostGIS engine.</p>
          </div>

          <div style={{ background: 'white', padding: '30px', borderRadius: '12px', border: '1px solid #ddd' }}>
            <div style={{ color: '#27ae60', marginBottom: '15px' }}><Shield size={32} /></div>
            <h3 style={{ marginBottom: '10px', fontWeight: '700' }}>Secure Admin</h3>
            <p style={{ fontSize: '14px', color: '#555', lineHeight: '1.6' }}>Granular control over data ingestion, user management, and system-wide spatial configurations.</p>
          </div>
        </section>

        <section style={{ background: '#222', color: 'white', padding: '40px', borderRadius: '12px', textAlign: 'center' }}>
          <h2 style={{ marginBottom: '15px' }}>Ready to explore?</h2>
          <p style={{ color: '#aaa', marginBottom: '25px' }}>Access your data with unprecedented speed and precision.</p>
          <button 
            onClick={() => navigate('/portal')}
            style={{ background: '#428bca', color: 'white', border: 'none', padding: '12px 30px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            Launch Map Viewer
          </button>
        </section>
      </div>
    </div>
  )
}

export default AboutPage
