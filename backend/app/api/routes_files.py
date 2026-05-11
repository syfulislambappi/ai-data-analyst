import os
import boto3
from urllib.parse import urlparse
from uuid import UUID
from typing import Optional
from fastapi import APIRouter, Depends, UploadFile, File as FastAPIFile, HTTPException, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, File as DBFile
from app.api.dependencies import get_current_user
from app.services.storage import upload_file_to_spaces
from fastapi.responses import FileResponse

router = APIRouter(prefix="/files", tags=["Files"])

@router.post("/upload")
async def upload_dataset(
    file: UploadFile = FastAPIFile(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Uploads a CSV or Excel file to Object Storage and saves metadata to the PostgreSQL database.
    """
    # 1. Validate file extension
    allowed_extensions = [".csv", ".xls", ".xlsx"]
    file_ext = ""
    if "." in file.filename:
        file_ext = f".{file.filename.split('.')[-1].lower()}"
    
    if file_ext not in allowed_extensions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only CSV and Excel files are allowed for data analysis."
        )

    # 2. Upload to DigitalOcean Spaces
    try:
        file_content = await file.read()
        file_size_in_bytes = len(file_content)
        await file.seek(0)

        file_url = await upload_file_to_spaces(file, current_user.id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to upload file to storage: {str(e)}"
        )

    # 3. Save record to PostgreSQL Database
    new_file = DBFile(
        user_id=current_user.id,
        original_name=file.filename,
        storage_url=file_url,
        is_generated=False,
        file_size=file_size_in_bytes
    )
    db.add(new_file)
    db.commit()
    db.refresh(new_file)

    return {
        "message": "File uploaded successfully",
        "file_id": new_file.id,
        "filename": new_file.original_name,
        "url": new_file.storage_url
    }
    
# 1. Fetch ONLY Raw Uploaded Data
@router.get("/")
def get_raw_files(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Returns only raw CSV/Excel files uploaded by the user."""
    files = db.query(DBFile).filter(
        DBFile.user_id == current_user.id,
        DBFile.is_generated == False # <-- Filter for raw data
    ).all()
    return files

# 2. Fetch ONLY AI-Generated Reports
@router.get("/reports")
def get_generated_reports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Returns only AI-generated PDF/Excel reports."""
    reports = db.query(DBFile).filter(
        DBFile.user_id == current_user.id,
        DBFile.is_generated == True # <-- Filter for AI reports
    ).all()
    return reports


@router.delete("/{file_id}")
def delete_file(
    file_id: UUID, 
    current_user: User = Depends(get_current_user), # <-- Replaced manual token logic with your clean dependency!
    db: Session = Depends(get_db)
):
    """Deletes a file securely from both the Database and DigitalOcean Spaces."""
    
    # 1. Find the file in the PostgreSQL database
    file_record = db.query(DBFile).filter(DBFile.id == file_id).first()
    
    if not file_record:
        raise HTTPException(status_code=404, detail="File not found in database.")
        
    # 2. Check Ownership (Tenant Isolation)
    if file_record.user_id != current_user.id:
         raise HTTPException(status_code=403, detail="You do not have permission to delete this file.")

    # 3. Delete from DigitalOcean Spaces
    try:
        # Extract the exact file key from the storage URL (e.g., 'uploads/my-file.csv')
        parsed_url = urlparse(file_record.storage_url)
        object_key = parsed_url.path.lstrip('/') 
        
        # Setup the Boto3 Client for DigitalOcean
        DO_SPACES_ENDPOINT = os.getenv("DO_SPACES_ENDPOINT", "https://sgp1.digitaloceanspaces.com")
        DO_SPACES_REGION = os.getenv("DO_SPACES_REGION", "sgp1")
        DO_SPACES_BUCKET = os.getenv("DO_SPACES_BUCKET", "ai-data-analyst-storage")
        
        s3_client = boto3.client(
            's3',
            region_name=DO_SPACES_REGION,
            endpoint_url=DO_SPACES_ENDPOINT,
            aws_access_key_id=os.getenv("DO_SPACES_KEY"),
            aws_secret_access_key=os.getenv("DO_SPACES_SECRET")
        )
        
        # Physically delete the object
        s3_client.delete_object(
            Bucket=DO_SPACES_BUCKET, 
            Key=object_key
        )
        print(f"SUCCESS: Physically deleted {object_key} from DigitalOcean!")
        
    except Exception as e:
        print(f"WARNING: Failed to delete physical file from cloud: {str(e)}")
        # We catch the error but allow the function to continue so the DB record still gets deleted
        
    # 4. Delete safely from PostgreSQL
    db.delete(file_record)
    db.commit()
    
    return {"message": "File successfully and securely deleted"}

@router.get("/reports/{filename}")
def download_generated_report(filename: str):
    """Serves generated PDF and Excel reports for download."""
    
    # 1. Point to the exact same 'reports' folder your tools use
    reports_dir = os.path.join(os.getcwd(), "reports")
    file_path = os.path.join(reports_dir, filename)
    
    # 2. Ensure the file actually exists
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Report file not found.")
        
    # 3. FileResponse automatically triggers a file download in the user's browser!
    return FileResponse(
        path=file_path, 
        filename=filename,
        media_type='application/octet-stream' # This strictly forces a download
    )