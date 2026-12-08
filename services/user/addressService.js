const Address = require("../../models/Address")

const getAllAddresses = async(userId)=>{
    return await Address.find({ userId }).sort({ isDefault: -1, createdAt: -1 });
}

const addAddress = async(userId, addressData)=>{
    if(addressData.isDefault){
        await Address.updateMany({ userId}, { isDefault: false})
    }

    return await Address.create({ userId, ...addressData})
}

const getAddressById = async(id, userId)=>{
    return await Address.findOne({ _id: id, userId})
};

const updateAddress = async(id, userId, addressData)=>{
    if(addressData.isDefault){
        await Address.updateMany({ userId }, { isDefault: false});
    }

    return await Address.findOneAndUpdate({ _id: id, userId }, addressData,{ new:true});
};

const setDefaultAddress = async(id, userId)=>{
    const address = await Address.findOne({ _id: id, userId });
    if(!address) return null;

    await Address.updateMany({ userId }, { isDefault: false });
    address.isDefault = true;
    await address.save();
    return address;
};

const deleteAddress = async(id, userId)=>{
    return await Address.findOneAndDelete({ _id: id, userId})
};

module.exports = {
    getAllAddresses,
    addAddress,
    getAddressById,
    updateAddress,
    setDefaultAddress,
    deleteAddress
}