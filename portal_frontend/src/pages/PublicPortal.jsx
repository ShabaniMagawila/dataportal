import React, { useState, useEffect } from 'react'
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet'
import { 
  Layers, Download, Info, Globe, ChevronLeft, ChevronRight, 
  MapPin, Shield, Wrench, List, Search, Theater, Route, Eye, EyeOff,
  FileText, Table, Database, X
} from 'lucide-react'
import axios from 'axios'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useNavigate } from 'react-router-dom'

const API_BASE = '/api/v1'

const ZoomToFeatures = ({ data }) => {
  const map = useMap()
  useEffect(() => {
    if (data && data.features && data.features.length > 0) {
      const geoJsonLayer = L.geoJSON(data)
      map.fitBounds(geoJsonLayer.getBounds(), { padding: [20, 20] })
    }
  }, [data, map])
  return null
}

const PublicPortal = () => {
  const navigate = useNavigate()
  const [datasets, setDatasets] = useState([])
  const [activeLayers, setActiveLayers] = useState({}) // { slug: { info, geoData } }
  const [loading, setLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDatasetForDownload, setSelectedDatasetForDownload] = useState(null)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState(0)
  const [selectedFormats, setSelectedFormats] = useState([]) // e.g. ['geojson', 'xlsx']

  const fetchDatasets = async () => {
    try {
      const { data } = await axios.get(`${API_BASE}/datasets/?public=true`)
      setDatasets(data)
    } catch (err) {
      console.error('Error fetching datasets', err)
    }
  }

  const handleDownload = async (slug, formats) => {
    if (formats.length === 0) {
      alert("Please select at least one format")
      return
    }
    
    setIsDownloading(true)
    setDownloadProgress(0)
    
    try {
      const stepSize = 100 / formats.length
      
      for (let i = 0; i < formats.length; i++) {
        const format = formats[i]
        const response = await axios.get(`${API_BASE}/datasets/${slug}/download?format=${format}`, {
          responseType: 'blob',
          onDownloadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const currentFilePercent = (progressEvent.loaded / progressEvent.total) * stepSize
              const overallPercent = Math.round((i * stepSize) + currentFilePercent)
              setDownloadProgress(overallPercent)
            }
          }
        })
        
        const url = window.URL.createObjectURL(new Blob([response.data]))
        const link = document.createElement('a')
        link.href = url
        link.setAttribute('download', `${slug}.${format === 'shp' ? 'zip' : format}`)
        document.body.appendChild(link)
        link.click()
        link.remove()
        
        setDownloadProgress(Math.round((i + 1) * stepSize))
      }
      
      setSelectedDatasetForDownload(null)
      setSelectedFormats([]) // Reset
    } catch (err) {
      alert("Some downloads failed. Please try again.")
    } finally {
      setIsDownloading(false)
      setDownloadProgress(0)
    }
  }

  useEffect(() => {
    fetchDatasets()
  }, [])

  const toggleLayer = async (slug) => {
    // If already active, remove it
    if (activeLayers[slug]) {
      const newLayers = { ...activeLayers }
      delete newLayers[slug]
      setActiveLayers(newLayers)
      return
    }

    setLoading(true)
    try {
      const ds = datasets.find(d => d.slug === slug)
      const { data } = await axios.get(`${API_BASE}/datasets/${slug}/features?simplify=0.0001`)
      
      setActiveLayers(prev => ({
        ...prev,
        [slug]: { info: ds, geoData: data }
      }))
    } catch (err) {
      console.error('Error loading features', err)
    } finally {
      setLoading(false)
    }
  }

  const filteredDatasets = datasets.filter(ds => 
    ds.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="bootleaf-container">
      {/* 1. Industrial Top Navbar */}
      <nav className="bootleaf-navbar">
        <div className="flex items-center">
          <div className="navbar-brand">BootLeaf</div>
          <div className="navbar-links">
             <div className="nav-link" onClick={() => navigate('/')}><Info size={14} /> About</div>
             <div className="nav-link"><Wrench size={14} /> Tools</div>
             <div className="nav-link" onClick={() => {
                const activeSlugs = Object.keys(activeLayers);
                if (activeSlugs.length > 0) window.open(`${API_BASE}/datasets/${activeSlugs[0]}/download`)
             }}><Download size={14} /> Download</div>
             <div className="nav-link"><List size={14} /> POI List</div>
             <div 
                onClick={() => navigate('/admin')}
                className="nav-link"
                style={{color: '#428bca'}}
              >
                <Shield size={14} /> Admin
              </div>
          </div>
        </div>

        <div className="navbar-search">
           <input 
             type="text" 
             placeholder="Search"
             value={searchQuery}
             onChange={e => setSearchQuery(e.target.value)}
           />
           <Search style={{position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)'}} size={12} />
        </div>
      </nav>

      <div className="main-content">
        {/* 2. Left Sidebar (Points of Interest) */}
        <div className="bootleaf-sidebar" style={{ width: sidebarOpen ? '300px' : '0' }}>
          <div className="sidebar-header">
            <span>Points of Interest</span>
            <ChevronLeft onClick={() => setSidebarOpen(false)} style={{cursor: 'pointer', border: '1px solid #ddd', background: 'white'}} size={18} />
          </div>

          <div className="sidebar-tools">
            <input 
              type="text" 
              placeholder="Search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            <button className="btn-sort">Sort</button>
          </div>

          <div className="poi-list overflow-y-auto">
            {filteredDatasets.map((ds, idx) => (
              <div 
                key={ds.id}
                onClick={() => toggleLayer(ds.slug)}
                className="poi-item"
                style={{ background: activeLayers[ds.slug] ? '#f4f4f4' : 'transparent' }}
              >
                <div className={`poi-icon ${
                  ds.geom_type === 'Point' ? 'icon-blue' : 
                  ds.geom_type === 'Line' ? 'icon-purple' : 'icon-green'
                }`}>
                   {ds.geom_type === 'Point' && <MapPin size={14} />}
                   {ds.geom_type === 'Line' && <Route size={14} />}
                   {(ds.geom_type === 'Polygon' || !ds.geom_type) && <Layers size={14} />}
                </div>
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <div style={{ textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden', fontWeight: '500' }}>
                    {ds.name}
                  </div>
                  <div style={{ fontSize: '10px', color: '#999', marginTop: '2px', display: 'flex', gap: '5px' }}>
                    <span>Source: {ds.source_org || 'Ministry'}</span>
                    <span style={{ 
                       color: ds.sector === 'Government' ? '#3498db' : '#9b59b6',
                       fontWeight: 'bold'
                    }}>
                      • {ds.sector}
                    </span>
                  </div>
                </div>
                <div 
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedDatasetForDownload(ds);
                  }}
                  style={{ 
                    cursor: 'pointer', 
                    padding: '2px 8px', 
                    color: '#ccc',
                    transition: 'color 0.2s'
                  }}
                  title="Download Dataset"
                  onMouseOver={(e) => e.currentTarget.style.color = '#428bca'}
                  onMouseOut={(e) => e.currentTarget.style.color = '#ccc'}
                >
                  <Download size={14} />
                </div>
                <div 
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleLayer(ds.slug);
                  }}
                  style={{ 
                    cursor: 'pointer', 
                    padding: '2px 8px', 
                    color: activeLayers[ds.slug] ? '#428bca' : '#ccc',
                    transition: 'color 0.2s'
                  }}
                >
                  {activeLayers[ds.slug] ? <Eye size={16} /> : <EyeOff size={16} />}
                </div>
                <ChevronRight size={12} style={{color: '#ccc'}} />
              </div>
            ))}
          </div>
        </div>

        {!sidebarOpen && (
          <div 
            onClick={() => setSidebarOpen(true)}
            style={{
              position: 'absolute', left: 0, top: '50%', zIndex: 2001, 
              background: 'white', border: '1px solid #ddd', borderLeft: 0, 
              padding: '10px 5px', cursor: 'pointer'
            }}
          >
            <ChevronRight size={18} />
          </div>
        )}

        {/* 3. Map Area */}
        <main style={{ flex: 1, position: 'relative' }}>
          <MapContainer preferCanvas={true} center={[-6.1659, 35.7516]} zoom={6} scrollWheelZoom={true} zoomControl={false} className="leaflet-container">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {Object.values(activeLayers).map((layer, idx) => (
              <React.Fragment key={layer.info.slug}>
                <ZoomToFeatures data={layer.geoData} />
                <GeoJSON 
                  data={layer.geoData} 
                  style={{ 
                    color: '#222', 
                    weight: 2, 
                    fillOpacity: 0.2, 
                    fillColor: idx % 3 === 0 ? '#8e44ad' : idx % 3 === 1 ? '#27ae60' : '#2980b9' 
                  }}
                  pointToLayer={(feature, latlng) => {
                    return L.circleMarker(latlng, {
                      radius: 6, 
                      fillColor: idx % 3 === 0 ? '#8e44ad' : idx % 3 === 1 ? '#27ae60' : '#2980b9', 
                      color: "#fff", 
                      weight: 1, 
                      fillOpacity: 0.8
                    });
                  }}
                  onEachFeature={(feature, layerObj) => {
                    if (feature.properties) {
                      const popupContent = `
                        <div class="bootleaf-popup">
                          <h4 style="font-weight: bold; margin-bottom: 5px;">${layer.info.name}</h4>
                          <div style="font-size: 11px;">
                            ${Object.entries(feature.properties)
                              .map(([key, val]) => `<div><strong>${key}:</strong> ${val}</div>`)
                              .join('')}
                          </div>
                        </div>
                      `;
                      layerObj.bindPopup(popupContent);
                    }
                  }}
                />
              </React.Fragment>
            ))}
            
            {/* Layer Control Panel */}
            <div className="layer-control">
               <div style={{fontWeight: 'bold', marginBottom: '8px'}}>Basemaps</div>
               <label><input type="radio" checked readOnly /> Street Map</label>
               <label><input type="radio" disabled /> Satellite</label>
               
               <div className="layer-section">Reference</div>
               <label><input type="checkbox" checked readOnly /> Boroughs</label>
               
               <div className="layer-section">Datasets</div>
               {Object.values(activeLayers).map(layer => (
                 <label key={layer.info.slug}>
                   <input type="checkbox" checked readOnly /> {layer.info.name}
                 </label>
               ))}
               {Object.keys(activeLayers).length === 0 && (
                 <div style={{color: '#999', fontStyle: 'italic'}}>No active layers</div>
               )}
            </div>
          </MapContainer>

          {loading && (
            <div style={{
              position: 'absolute', inset: 0, zIndex: 2000, 
              background: 'rgba(255,255,255,0.5)', display: 'flex', 
              alignItems: 'center', justifyContent: 'center'
            }}>
               <div style={{ background: 'white', padding: '15px', borderRadius: '4px', border: '1px solid #ddd', fontWeight: 'bold' }}>
                  Loading Data...
               </div>
            </div>
          )}
        </main>
      </div>
      {/* 4. Download Format Selection Modal */}
      {selectedDatasetForDownload && (
        <div 
          onClick={() => setSelectedDatasetForDownload(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 3000, 
            background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px'
          }}
        >
          <div 
            onClick={e => e.stopPropagation()}
            style={{
              background: 'white', border: '1px solid #ddd', borderRadius: '12px',
              width: '100%', maxWidth: '450px', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.2)'
            }}
          >
            <div style={{ padding: '20px', borderBottom: '1px solid #f0f2f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8f9fa' }}>
               <h3 style={{ margin: 0, fontWeight: '800', fontSize: '18px' }}>Select Download Format</h3>
               <X onClick={() => setSelectedDatasetForDownload(null)} style={{ cursor: 'pointer', color: '#999' }} size={20} />
            </div>
            
            <div style={{ padding: '20px' }}>
              <div style={{ marginBottom: '15px', fontSize: '13px', color: '#666' }}>
                Dataset: <strong>{selectedDatasetForDownload.name}</strong>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                {[
                  { id: 'geojson', name: 'GeoJSON', desc: 'Standard web mapping format', icon: <Globe size={18} color="#428bca" /> },
                  { id: 'shp', name: 'ESRI Shapefile', desc: 'Desktop GIS (QGIS, ArcGIS)', icon: <Layers size={18} color="#8e44ad" /> },
                  { id: 'gpkg', name: 'GeoPackage', desc: 'Modern SQLite spatial format', icon: <Database size={18} color="#27ae60" /> },
                  { id: 'csv', name: 'CSV Spreadsheet', desc: 'Raw data for Excel/OpenOffice', icon: <FileText size={18} color="#f39c12" /> },
                  { id: 'xlsx', name: 'Excel (.xlsx)', desc: 'Professional spreadsheet for reports', icon: <Table size={18} color="#1d6f42" /> },
                ].map(fmt => (
                  <div 
                    key={fmt.id}
                    onClick={() => {
                      if (isDownloading) return;
                      setSelectedFormats(prev => 
                        prev.includes(fmt.id) ? prev.filter(f => f !== fmt.id) : [...prev, fmt.id]
                      )
                    }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '15px', padding: '12px',
                      border: '1px solid', borderRadius: '8px', cursor: isDownloading ? 'not-allowed' : 'pointer',
                      borderColor: selectedFormats.includes(fmt.id) ? '#428bca' : '#eee',
                      background: selectedFormats.includes(fmt.id) ? '#f0f7ff' : 'white',
                      transition: 'all 0.2s', opacity: isDownloading ? 0.6 : 1
                    }}
                  >
                    <input 
                      type="checkbox" 
                      checked={selectedFormats.includes(fmt.id)} 
                      readOnly 
                      style={{ cursor: 'pointer' }}
                    />
                    <div style={{ background: 'white', padding: '8px', borderRadius: '6px', border: '1px solid #eee' }}>{fmt.icon}</div>
                    <div style={{ flex: 1 }}>
                       <div style={{ fontWeight: '700', fontSize: '14px' }}>{fmt.name}</div>
                       <div style={{ fontSize: '11px', color: '#888' }}>{fmt.desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              {!isDownloading && (
                <button 
                  onClick={() => handleDownload(selectedDatasetForDownload.slug, selectedFormats)}
                  disabled={selectedFormats.length === 0}
                  style={{
                    width: '100%', marginTop: '20px', padding: '12px', borderRadius: '8px',
                    background: selectedFormats.length === 0 ? '#ccc' : '#428bca',
                    color: 'white', border: 'none', fontWeight: 'bold', cursor: 'pointer',
                    transition: 'background 0.2s'
                  }}
                >
                  Download {selectedFormats.length} {selectedFormats.length === 1 ? 'Format' : 'Formats'}
                </button>
              )}

              {isDownloading && (
                <div style={{ marginTop: '25px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #eee' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '12px' }}>
                    <span style={{ fontWeight: '600', color: '#428bca' }}>
                      {downloadProgress < 10 ? 'Generating File...' : 'Downloading...'}
                    </span>
                    <span style={{ fontWeight: 'bold' }}>{downloadProgress}%</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', background: '#e9ecef', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ 
                      width: `${downloadProgress}%`, 
                      height: '100%', 
                      background: 'linear-gradient(90deg, #428bca, #3498db)', 
                      transition: 'width 0.3s ease' 
                    }} />
                  </div>
                  <div style={{ marginTop: '8px', fontSize: '10px', color: '#999', textAlign: 'center' }}>
                    Please wait while we prepare your data. Do not close this window.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

export default PublicPortal
