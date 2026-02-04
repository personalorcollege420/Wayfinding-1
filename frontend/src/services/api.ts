import { Building, Floor, QRCode, Beacon, POI } from '../store/appStore';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const handleResponse = async (response: Response) => {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(error.detail || 'Request failed');
  }
  return response.json();
};

// Building APIs
export const buildingApi = {
  getAll: async (): Promise<Building[]> => {
    const response = await fetch(`${API_URL}/api/buildings`);
    return handleResponse(response);
  },
  
  getById: async (id: string): Promise<Building> => {
    const response = await fetch(`${API_URL}/api/buildings/${id}`);
    return handleResponse(response);
  },
  
  create: async (data: { name: string; description?: string; address?: string }): Promise<Building> => {
    const response = await fetch(`${API_URL}/api/buildings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  update: async (id: string, data: { name?: string; description?: string; address?: string }): Promise<Building> => {
    const response = await fetch(`${API_URL}/api/buildings/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  delete: async (id: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/buildings/${id}`, {
      method: 'DELETE',
    });
    return handleResponse(response);
  },
};

// Floor APIs
export const floorApi = {
  getAll: async (buildingId?: string): Promise<Floor[]> => {
    const url = buildingId 
      ? `${API_URL}/api/floors?building_id=${buildingId}`
      : `${API_URL}/api/floors`;
    const response = await fetch(url);
    return handleResponse(response);
  },
  
  getById: async (id: string): Promise<Floor> => {
    const response = await fetch(`${API_URL}/api/floors/${id}`);
    return handleResponse(response);
  },
  
  create: async (data: {
    building_id: string;
    floor_number: number;
    name: string;
    width?: number;
    height?: number;
    scale?: number;
    map_image?: string;
  }): Promise<Floor> => {
    const response = await fetch(`${API_URL}/api/floors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  update: async (id: string, data: {
    floor_number?: number;
    name?: string;
    width?: number;
    height?: number;
    scale?: number;
    map_image?: string;
  }): Promise<Floor> => {
    const response = await fetch(`${API_URL}/api/floors/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  delete: async (id: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/floors/${id}`, {
      method: 'DELETE',
    });
    return handleResponse(response);
  },
};

// QR Code APIs
export const qrCodeApi = {
  getAll: async (buildingId?: string, floorId?: string): Promise<QRCode[]> => {
    const params = new URLSearchParams();
    if (buildingId) params.append('building_id', buildingId);
    if (floorId) params.append('floor_id', floorId);
    const url = `${API_URL}/api/qrcodes${params.toString() ? '?' + params.toString() : ''}`;
    const response = await fetch(url);
    return handleResponse(response);
  },
  
  create: async (data: {
    building_id: string;
    floor_id: string;
    x: number;
    y: number;
    label?: string;
  }): Promise<QRCode> => {
    const response = await fetch(`${API_URL}/api/qrcodes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  validate: async (code: string): Promise<{
    valid: boolean;
    building_id?: string;
    floor_id?: string;
    x?: number;
    y?: number;
    label?: string;
    building_name?: string;
    floor_name?: string;
  }> => {
    const response = await fetch(`${API_URL}/api/qrcodes/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    return handleResponse(response);
  },
  
  delete: async (id: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/qrcodes/${id}`, {
      method: 'DELETE',
    });
    return handleResponse(response);
  },
};

// Beacon APIs
export const beaconApi = {
  getAll: async (buildingId?: string, floorId?: string): Promise<Beacon[]> => {
    const params = new URLSearchParams();
    if (buildingId) params.append('building_id', buildingId);
    if (floorId) params.append('floor_id', floorId);
    const url = `${API_URL}/api/beacons${params.toString() ? '?' + params.toString() : ''}`;
    const response = await fetch(url);
    return handleResponse(response);
  },
  
  create: async (data: {
    building_id: string;
    floor_id: string;
    uuid: string;
    major: number;
    minor: number;
    x: number;
    y: number;
    label?: string;
  }): Promise<Beacon> => {
    const response = await fetch(`${API_URL}/api/beacons`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  update: async (id: string, data: {
    uuid?: string;
    major?: number;
    minor?: number;
    x?: number;
    y?: number;
    label?: string;
  }): Promise<Beacon> => {
    const response = await fetch(`${API_URL}/api/beacons/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  delete: async (id: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/beacons/${id}`, {
      method: 'DELETE',
    });
    return handleResponse(response);
  },
};

// POI APIs
export const poiApi = {
  getAll: async (buildingId?: string, floorId?: string, category?: string): Promise<POI[]> => {
    const params = new URLSearchParams();
    if (buildingId) params.append('building_id', buildingId);
    if (floorId) params.append('floor_id', floorId);
    if (category) params.append('category', category);
    const url = `${API_URL}/api/pois${params.toString() ? '?' + params.toString() : ''}`;
    const response = await fetch(url);
    return handleResponse(response);
  },
  
  create: async (data: {
    building_id: string;
    floor_id: string;
    name: string;
    category: string;
    x: number;
    y: number;
    description?: string;
  }): Promise<POI> => {
    const response = await fetch(`${API_URL}/api/pois`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  update: async (id: string, data: {
    name?: string;
    category?: string;
    x?: number;
    y?: number;
    description?: string;
  }): Promise<POI> => {
    const response = await fetch(`${API_URL}/api/pois/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },
  
  delete: async (id: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/pois/${id}`, {
      method: 'DELETE',
    });
    return handleResponse(response);
  },
};
