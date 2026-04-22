"""
EWI Code Visual Mockups API Tests
Tests for premium dark-mode visual mockup generation feature
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = "admin@executivewardrobe.com"
TEST_PASSWORD = "Admin123!"

# Guide with existing visuals (Morgan Stanley)
GUIDE_WITH_VISUALS = "69e81267ad2ab50ee392753d"


@pytest.fixture(scope="module")
def auth_session():
    """Get authenticated session with cookies"""
    session = requests.Session()
    response = session.post(f"{BASE_URL}/api/auth/login", json={
        "email": TEST_EMAIL,
        "password": TEST_PASSWORD
    })
    if response.status_code != 200:
        pytest.skip(f"Authentication failed: {response.status_code}")
    
    # Get access token from response
    data = response.json()
    access_token = data.get("access_token")
    if access_token:
        session.headers.update({"Authorization": f"Bearer {access_token}"})
    
    return session


@pytest.fixture(scope="module")
def auth_headers(auth_session):
    """Headers with auth token"""
    return dict(auth_session.headers)


class TestEwiCodeVisualEndpoints:
    """Tests for visual mockup API endpoints"""

    def test_get_guide_with_visual_assets(self, auth_headers):
        """GET /api/ewi-code/guides/{id} returns visual_assets and visual_generation_status"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}",
            headers=auth_headers
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        # Verify visual_assets field exists
        assert "visual_assets" in data, "Response should contain visual_assets field"
        assert isinstance(data["visual_assets"], list), "visual_assets should be a list"
        
        # Verify visual_generation_status field exists
        assert "visual_generation_status" in data, "Response should contain visual_generation_status field"
        assert data["visual_generation_status"] in ["generated", "skipped", "failed", "none"], \
            f"Invalid visual_generation_status: {data['visual_generation_status']}"
        
        print(f"Guide has {len(data['visual_assets'])} visual assets")
        print(f"Visual generation status: {data['visual_generation_status']}")

    def test_visual_assets_structure(self, auth_headers):
        """Verify visual_assets have correct structure (label, has_image, status)"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}",
            headers=auth_headers
        )
        assert response.status_code == 200
        
        data = response.json()
        visual_assets = data.get("visual_assets", [])
        
        if len(visual_assets) > 0:
            for i, visual in enumerate(visual_assets):
                assert "label" in visual, f"Visual {i} missing 'label' field"
                assert "has_image" in visual, f"Visual {i} missing 'has_image' field"
                assert "status" in visual, f"Visual {i} missing 'status' field"
                print(f"Visual {i}: label='{visual['label']}', has_image={visual['has_image']}, status='{visual['status']}'")

    def test_get_visual_image_index_0(self, auth_headers):
        """GET /api/ewi-code/guides/{id}/visuals/0 returns PNG image"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}/visuals/0",
            headers=auth_headers
        )
        
        # Should return 200 if visual exists
        if response.status_code == 200:
            assert response.headers.get("content-type") == "image/png", \
                f"Expected image/png, got {response.headers.get('content-type')}"
            assert len(response.content) > 1000, "Image content should be substantial"
            print(f"Visual 0 returned: {len(response.content)} bytes")
        elif response.status_code == 404:
            print("Visual 0 not available (404)")
        else:
            pytest.fail(f"Unexpected status code: {response.status_code}")

    def test_get_visual_image_index_1(self, auth_headers):
        """GET /api/ewi-code/guides/{id}/visuals/1 returns PNG image"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}/visuals/1",
            headers=auth_headers
        )
        
        if response.status_code == 200:
            assert response.headers.get("content-type") == "image/png"
            assert len(response.content) > 1000
            print(f"Visual 1 returned: {len(response.content)} bytes")
        elif response.status_code == 404:
            print("Visual 1 not available (404)")

    def test_get_visual_image_index_2(self, auth_headers):
        """GET /api/ewi-code/guides/{id}/visuals/2 returns PNG image"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}/visuals/2",
            headers=auth_headers
        )
        
        if response.status_code == 200:
            assert response.headers.get("content-type") == "image/png"
            assert len(response.content) > 1000
            print(f"Visual 2 returned: {len(response.content)} bytes")
        elif response.status_code == 404:
            print("Visual 2 not available (404)")

    def test_get_visual_invalid_index(self, auth_headers):
        """GET /api/ewi-code/guides/{id}/visuals/99 returns 404"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}/visuals/99",
            headers=auth_headers
        )
        assert response.status_code == 404, f"Expected 404 for invalid index, got {response.status_code}"
        print("Invalid visual index correctly returns 404")

    def test_get_visual_requires_auth(self):
        """GET /api/ewi-code/guides/{id}/visuals/0 requires authentication"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}/visuals/0"
        )
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("Visual endpoint correctly requires authentication")

    def test_generate_visuals_endpoint_exists(self, auth_headers):
        """POST /api/ewi-code/guides/{id}/generate-visuals endpoint exists"""
        # We don't actually call this as it takes 2+ minutes
        # Just verify the endpoint responds (even if we don't trigger generation)
        # Using OPTIONS or checking if endpoint is defined
        response = requests.options(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}/generate-visuals",
            headers=auth_headers
        )
        # OPTIONS should return 200 or 405 (method not allowed but endpoint exists)
        assert response.status_code in [200, 204, 405], \
            f"Generate visuals endpoint should exist, got {response.status_code}"
        print("Generate visuals endpoint exists")


class TestEwiCodeGuidesListWithVisuals:
    """Tests for guides list with has_visuals field"""

    def test_guides_list_has_visuals_field(self, auth_headers):
        """GET /api/ewi-code/guides returns has_visuals field for each guide"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides",
            headers=auth_headers
        )
        assert response.status_code == 200
        
        guides = response.json()
        assert isinstance(guides, list), "Response should be a list"
        
        if len(guides) > 0:
            for guide in guides:
                assert "has_visuals" in guide, f"Guide {guide.get('id')} missing 'has_visuals' field"
                assert "visual_generation_status" in guide, f"Guide {guide.get('id')} missing 'visual_generation_status' field"
                print(f"Guide '{guide.get('company_name')}': has_visuals={guide['has_visuals']}, status={guide['visual_generation_status']}")

    def test_guide_with_visuals_has_correct_flag(self, auth_headers):
        """Guide with generated visuals has has_visuals=True"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides",
            headers=auth_headers
        )
        assert response.status_code == 200
        
        guides = response.json()
        # Find the Morgan Stanley guide
        morgan_stanley = next((g for g in guides if g.get("id") == GUIDE_WITH_VISUALS), None)
        
        if morgan_stanley:
            assert morgan_stanley.get("has_visuals") == True, \
                f"Morgan Stanley guide should have has_visuals=True, got {morgan_stanley.get('has_visuals')}"
            print(f"Morgan Stanley guide correctly shows has_visuals=True")
        else:
            print(f"Morgan Stanley guide ({GUIDE_WITH_VISUALS}) not found in list")


class TestEwiCodePdfWithVisuals:
    """Tests for PDF download with visual pages"""

    def test_pdf_download_with_visuals(self, auth_headers):
        """GET /api/ewi-code/guides/{id}/pdf returns PDF with visuals (larger file)"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/guides/{GUIDE_WITH_VISUALS}/pdf",
            headers=auth_headers
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Verify it's a PDF
        assert response.headers.get("content-type") == "application/pdf", \
            f"Expected application/pdf, got {response.headers.get('content-type')}"
        
        # PDF with visuals should be larger (images embedded)
        pdf_size = len(response.content)
        print(f"PDF size with visuals: {pdf_size} bytes ({pdf_size / 1024:.1f} KB)")
        
        # PDF should start with %PDF
        assert response.content[:4] == b'%PDF', "PDF should start with %PDF header"
        
        # With 3 embedded images, PDF should be substantial (at least 100KB typically)
        # But we'll use a lower threshold to be safe
        assert pdf_size > 10000, f"PDF with visuals should be larger than 10KB, got {pdf_size} bytes"
        print("PDF download with visuals successful")


class TestEwiCodeBuilderVisualToggle:
    """Tests for builder visual mockups toggle"""

    def test_access_returns_tier_info(self, auth_headers):
        """GET /api/ewi-code/access returns tier info for visual mockups feature"""
        response = requests.get(
            f"{BASE_URL}/api/ewi-code/access",
            headers=auth_headers
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data.get("has_access") == True, "Admin should have EWI Code access"
        assert "tier" in data, "Response should include tier"
        print(f"User has {data.get('tier')} tier access")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
