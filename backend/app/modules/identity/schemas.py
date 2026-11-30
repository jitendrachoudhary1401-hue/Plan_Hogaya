from typing import List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=32)
    account_type: Literal["b2c", "b2b_user"] = "b2c"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class OrganizationCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    org_type: Literal["agency", "corporate"]
    gstin_or_tax_id: Optional[str] = Field(default=None, max_length=64)
    default_currency: str = Field(default="INR", min_length=3, max_length=3)
    default_timezone: str = Field(default="Asia/Kolkata", min_length=2, max_length=64)


class OrganizationMemberAddRequest(BaseModel):
    email: EmailStr
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    role_code: Literal["org_admin", "agency_agent", "corporate_manager", "finance_viewer", "traveler"]
    spending_limit_minor: Optional[int] = Field(default=None, ge=0)


class MemberSummary(BaseModel):
    id: str
    user_id: str
    email: str
    full_name: str
    role_code: str
    role_name: str
    status: str
    spending_limit_minor: Optional[int] = None


class OrganizationDetailResponse(BaseModel):
    id: str
    name: str
    org_type: str
    slug: str
    gstin_or_tax_id: Optional[str] = None
    default_currency: str
    default_timezone: str
    members: List[MemberSummary]
